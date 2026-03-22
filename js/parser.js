/**
 * parser.js — Statement ingestion engine
 *
 * Supports:
 *   - HDFC Credit Card PDF statements
 *   - HDFC Bank Account PDF statements
 *   - Generic CSV (date, description, debit, credit columns)
 *   - SBI / ICICI / Axis CSV exports (auto-detected)
 */

const Parser = (() => {

  /* ── Tag classification rules ── */
  const TAG_RULES = [
    { tag: 'food', re: /swiggy|zomato|food|restaurant|domino|pizza|burger|cafe|meghana|bundl|blinkit food/i },
    { tag: 'grocery', re: /zepto|blinkit|grofer|bigbasket|instamart|dmart|more super|reliance fresh/i },
    { tag: 'emi', re: /\bemi\b|offus emi|smartemi|dial.an.emi|aggregatoremi/i },
    { tag: 'rent', re: /zolo|rental|rent|pg |paying guest|nobroker/i },
    { tag: 'fee', re: /procng fee|processing fee|igst|gst|cgst|sgst|rental transaction charge|cashback redemption fee/i },
    { tag: 'credit', re: /aggregatoremi-offuscredit|dial an emi|cc payment|cashback for redemption|refund|credit/i },
    { tag: 'travel', re: /uber|ola|rapido|irctc|makemytrip|redbus|airline|railways/i },
    { tag: 'health', re: /pharmeasy|netmeds|apollo|1mg|manmatters|healthkart|clinic|hospital|doctor/i },
    { tag: 'shopping', re: /amazon|flipkart|myntra|ajio|zudio|meesho|nykaa|blink commerce/i },
    { tag: 'utility', re: /gpay utilities|electricity|bescom|water bill|broadband|jio|airtel|vodafone/i },
    { tag: 'transfer', re: /upi|neft|imps|transfer|payzapp|phonepe|gpay|paytm/i },
  ];

  function classify(name) {
    for (const rule of TAG_RULES) {
      if (rule.re.test(name)) return rule.tag;
    }
    return 'other';
  }

  function makeId(date, name, amount) {
    return btoa(`${date}|${name.slice(0, 20)}|${amount}`).replace(/=/g, '');
  }

  function parseDateStr(raw) {
    // "25/01/2026" → "2026-01-25"
    const m1 = raw.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (m1) return `${m1[3]}-${m1[2]}-${m1[1]}`;
    // "2026-01-25" already
    const m2 = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m2) return raw;
    // "25 Jan 2026"
    const months = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
    };
    const m3 = raw.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
    if (m3) return `${m3[3]}-${months[m3[2].toLowerCase()]}-${m3[1].padStart(2, '0')}`;
    return null;
  }

  function toYM(isoDate) {
    return isoDate ? isoDate.slice(0, 7) : '';
  }

  function parseAmount(str) {
    if (!str) return 0;
    return parseFloat(String(str).replace(/[₹,\s]/g, '')) || 0;
  }

  /* ──────────────────────────────────────────
     PDF TEXT EXTRACTION (using PDF.js)
  ────────────────────────────────────────── */
  async function extractPdfText(file, password = null) {
    const pdfjsLib = window['pdfjs-dist/build/pdf'];
    if (!pdfjsLib) {
      // Fallback: read as text (for text-layer PDFs)
      return new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = e => res(e.target.result);
        reader.onerror = rej;
        reader.readAsText(file);
      });
    }

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password
    });

    let pdf;
    try {
      pdf = await loadingTask.promise;
    } catch (err) {
      if (err.name === 'PasswordException') {
        throw new Error('PASSWORD_REQUIRED');
      }
      throw err;
    }

    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');
      fullText += pageText + '\n';
    }
    return fullText;
  }

  /* ──────────────────────────────────────────
     HDFC CREDIT CARD PDF PARSER
  ────────────────────────────────────────── */
  function parseHdfcCreditCard(text) {
    const transactions = [];

    // Match lines like: "25/01/2026| 18:12  EMI WWW AMAZON INGURGAON  C 15,719.97"
    // or "25/01/2026| 18:12  Swiggy  C 500.00"
    const lineRe = /(\d{2}\/\d{2}\/\d{4})\s*\|\s*[\d:]+\s+(?:EMI\s+)?([^\n\r₹C]{4,60?}?)\s+([C+\-]?\s*[\d,]+\.?\d*)/g;

    let match;
    while ((match = lineRe.exec(text)) !== null) {
      const rawDate = match[1];
      const rawName = match[2].trim().replace(/\s+/g, ' ');
      const rawAmt = match[3].replace(/[C\+\s]/g, '');
      const amount = parseAmount(rawAmt);

      if (!rawDate || !rawName || amount <= 0) continue;
      if (rawName.length < 3) continue;

      const date = parseDateStr(rawDate);
      if (!date) continue;

      // Determine debit/credit
      // Credits in HDFC CC are marked with + or are aggregator credits
      const isCredit = /^\+/.test(match[3]) ||
        /aggregatoremi-offuscredit|cashback for redemption|dial an emi|refund|payment|credit/i.test(rawName);

      const tag = classify(rawName);

      transactions.push({
        id: makeId(date, rawName, amount),
        date,
        month: toYM(date),
        name: rawName,
        amount,
        type: isCredit ? 'cr' : 'dr',
        tag: isCredit && tag !== 'emi' && tag !== 'fee' ? 'credit' : tag,
        source: 'HDFC Credit Card',
      });
    }

    return transactions;
  }

  /* ──────────────────────────────────────────
     HDFC BANK ACCOUNT PDF / TEXT PARSER
  ────────────────────────────────────────── */
  function parseHdfcBank(text) {
    const transactions = [];
    // Date  Narration  Chq/Ref  Value Date  Withdrawal  Deposit  Balance
    const lineRe = /(\d{2}\/\d{2}\/\d{2,4})\s+(.{5,60}?)\s{2,}[\w\/]+\s+\d{2}\/\d{2}\/\d{2,4}\s+([\d,]*\.?\d*)\s+([\d,]*\.?\d*)/g;

    let match;
    while ((match = lineRe.exec(text)) !== null) {
      const date = parseDateStr(match[1]);
      const name = match[2].trim().replace(/\s+/g, ' ');
      const debit = parseAmount(match[3]);
      const credit = parseAmount(match[4]);

      if (!date) continue;
      if (debit <= 0 && credit <= 0) continue;

      const amount = debit > 0 ? debit : credit;
      const type = debit > 0 ? 'dr' : 'cr';
      const tag = type === 'cr' ? 'credit' : classify(name);

      transactions.push({
        id: makeId(date, name, amount),
        date, month: toYM(date), name, amount, type, tag,
        source: 'HDFC Bank Account',
      });
    }
    return transactions;
  }

  /* ──────────────────────────────────────────
     GENERIC CSV PARSER
     Auto-detects column layout from header row
  ────────────────────────────────────────── */
  function parseCsv(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return [];

    const header = lines[0].toLowerCase().split(',').map(h => h.replace(/['"]/g, '').trim());

    // Map header → column index
    const idx = {
      date: findCol(header, ['date', 'txn date', 'transaction date', 'value date']),
      description: findCol(header, ['description', 'narration', 'particulars', 'details', 'merchant']),
      debit: findCol(header, ['debit', 'withdrawal', 'dr', 'amount(dr)']),
      credit: findCol(header, ['credit', 'deposit', 'cr', 'amount(cr)']),
      amount: findCol(header, ['amount', 'txn amount']),
      type: findCol(header, ['type', 'txn type']),
    };

    if (idx.date < 0 || idx.description < 0) return [];

    const transactions = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      if (cols.length < 2) continue;

      const rawDate = cols[idx.date]?.replace(/['"]/g, '').trim();
      const name = cols[idx.description]?.replace(/['"]/g, '').trim();
      const date = parseDateStr(rawDate);

      if (!date || !name) continue;

      let amount = 0, type = 'dr';

      if (idx.debit >= 0 && idx.credit >= 0) {
        const d = parseAmount(cols[idx.debit]);
        const c = parseAmount(cols[idx.credit]);
        if (d > 0) { amount = d; type = 'dr'; }
        else if (c > 0) { amount = c; type = 'cr'; }
        else continue;
      } else if (idx.amount >= 0) {
        amount = parseAmount(cols[idx.amount]);
        if (idx.type >= 0) {
          type = /cr|credit|deposit/i.test(cols[idx.type]) ? 'cr' : 'dr';
        } else {
          type = amount < 0 ? 'cr' : 'dr';
          amount = Math.abs(amount);
        }
      }

      if (amount <= 0) continue;

      const tag = type === 'cr' ? 'credit' : classify(name);
      transactions.push({
        id: makeId(date, name, amount),
        date, month: toYM(date), name, amount, type, tag,
        source: 'CSV Import',
      });
    }

    return transactions;
  }

  function findCol(header, candidates) {
    for (const c of candidates) {
      const i = header.findIndex(h => h.includes(c));
      if (i >= 0) return i;
    }
    return -1;
  }

  function splitCsvLine(line) {
    const result = [];
    let current = '', inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; }
      else if (ch === ',' && !inQuotes) { result.push(current); current = ''; }
      else { current += ch; }
    }
    result.push(current);
    return result;
  }

  /* ──────────────────────────────────────────
     DETECT FORMAT & DISPATCH
  ────────────────────────────────────────── */
  function detectAndParse(text, filename) {
    const lower = filename.toLowerCase();

    // HDFC Credit Card
    if (/millennia|creditcard|credit.card/.test(lower) ||
      /HDFC Bank Credit Cards|Millennia Credit Card/i.test(text) ||
      /Billing Period|TOTAL AMOUNT DUE|Domestic Transactions/i.test(text)) {
      return { format: 'HDFC Credit Card', transactions: parseHdfcCreditCard(text) };
    }

    // HDFC Bank Account
    if (/hdfc.*(bank|account|stmt)|account.*statement/i.test(lower) ||
      /Opening Balance|Closing Balance|Withdrawal Amt/i.test(text)) {
      return { format: 'HDFC Bank Account', transactions: parseHdfcBank(text) };
    }

    // CSV
    if (lower.endsWith('.csv') || text.includes(',')) {
      return { format: 'CSV', transactions: parseCsv(text) };
    }

    // Last resort: try CC parser
    const cc = parseHdfcCreditCard(text);
    if (cc.length > 0) return { format: 'HDFC Credit Card (auto)', transactions: cc };

    return { format: 'Unknown', transactions: [] };
  }

  /* ──────────────────────────────────────────
     MAIN ENTRY POINT
  ────────────────────────────────────────── */
  async function processFile(file, onLog, password = null) {
    const log = onLog || console.log;
    log('info', `Reading ${file.name} (${(file.size / 1024).toFixed(1)} KB)…`);

    let text = '';

    if (file.name.toLowerCase().endsWith('.pdf')) {
      log('info', 'Extracting text from PDF…');
      try {
        text = await extractPdfText(file, password);
        log('ok', `Extracted ${text.length} characters from PDF`);
      } catch (e) {
        if (e.message === 'PASSWORD_REQUIRED') {
          log('info', 'Password required for this PDF');
          return { format: 'PASSWORD_REQUIRED', transactions: [] };
        }
        log('err', `PDF extraction failed: ${e.message}`);
        return { format: 'Error', transactions: [] };
      }
    } else {
      text = await file.text();
    }

    const { format, transactions } = detectAndParse(text, file.name);
    log(transactions.length > 0 ? 'ok' : 'warn',
      `Detected format: ${format} — found ${transactions.length} transactions`);

    if (transactions.length === 0) {
      log('warn', 'No transactions parsed. Try a CSV export from your bank app.');
    }

    return { format, transactions };
  }

  return { processFile, classify, parseDateStr, toYM };
})();
