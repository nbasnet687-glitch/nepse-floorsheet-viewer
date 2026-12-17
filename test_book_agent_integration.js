const fs = require('fs');

// Test Gemini Tool Declaration Schema
const bookToolsDeclaration = {
  function_declarations: [
    {
      name: 'get_book_info',
      description: 'Returns the total number of pages in the book and page index range.'
    },
    {
      name: 'read_pages',
      description: 'Reads text from a range of pages (1-indexed, inclusive). Keep range small (1-5 pages) to prevent context spikes.',
      parameters: {
        type: 'OBJECT',
        properties: {
          start_page: { type: 'INTEGER', description: 'Start page (1-indexed)' },
          end_page: { type: 'INTEGER', description: 'End page (1-indexed, inclusive)' }
        },
        required: ['start_page', 'end_page']
      }
    },
    {
      name: 'search_book',
      description: 'Searches the book for a specific keyword and returns matching page numbers.',
      parameters: {
        type: 'OBJECT',
        properties: {
          keyword: { type: 'STRING', description: 'Keyword or phrase to search for' }
        },
        required: ['keyword']
      }
    },
    {
      name: 'take_note',
      description: 'Saves an important finding, trading rule, summary, or quote to the agent scratchpad.',
      parameters: {
        type: 'OBJECT',
        properties: {
          note: { type: 'STRING', description: 'The trading rule, setup, or quote to save' }
        },
        required: ['note']
      }
    },
    {
      name: 'read_notes',
      description: 'Reads all notes and trading rules taken so far in this session.'
    }
  ]
};

console.log('Tools declaration count:', bookToolsDeclaration.function_declarations.length);

// Test ClientBookEnvironment
class ClientBookEnvironment {
  constructor(text, title = 'Trading Book', author = 'Market Veteran', pagesList = null) {
    this.title = title;
    this.author = author;
    this.notes = [];

    if (Array.isArray(pagesList) && pagesList.length > 0) {
      this.pages = pagesList;
    } else {
      // Chunk text into pseudo-pages of ~1800 chars
      const chunkSize = 1800;
      this.pages = [];
      const clean = (text || '').trim();
      for (let i = 0; i < clean.length; i += chunkSize) {
        this.pages.push(clean.slice(i, i + chunkSize));
      }
      if (this.pages.length === 0) this.pages.push(clean || 'Empty book text.');
    }
    this.total_pages = this.pages.length;
  }

  get_book_info() {
    return `The book "${this.title}" by ${this.author} has ${this.total_pages} pages (indexed 1 to ${this.total_pages}).`;
  }

  read_pages(start_page, end_page) {
    const s = parseInt(start_page, 10);
    let e = parseInt(end_page, 10);
    if (isNaN(s) || isNaN(e) || s < 1 || e > this.total_pages || s > e) {
      return `Error: Invalid page range. Valid pages are 1 to ${this.total_pages}.`;
    }
    if (e - s > 10) e = s + 10;
    const out = [];
    for (let i = s - 1; i < e; i++) {
      out.push(`--- PAGE ${i + 1} ---\n${this.pages[i]}`);
    }
    return out.join('\n');
  }

  search_book(keyword) {
    const kw = String(keyword || '').toLowerCase().trim();
    if (!kw) return 'Please provide a search keyword.';
    const matches = [];
    for (let i = 0; i < this.pages.length; i++) {
      if (this.pages[i].toLowerCase().includes(kw)) {
        matches.push(i + 1);
      }
    }
    if (matches.length === 0) return `No matches found for '${keyword}'.`;
    return `Keyword '${keyword}' found on pages: ${matches.slice(0, 30).join(', ')}`;
  }

  take_note(note) {
    const n = String(note || '').trim();
    if (!n) return 'Empty note not saved.';
    this.notes.push(n);
    return `Note saved successfully (#${this.notes.length}).`;
  }

  read_notes() {
    if (this.notes.length === 0) return 'No notes taken yet.';
    return this.notes.map((n, i) => `${i + 1}. ${n}`).join('\n');
  }
}

const sampleText = `
Chapter 1: Wyckoff Law of Supply and Demand.
When demand exceeds supply, price rises.
Chapter 2: Accumulation Phase C Spring Test.
The Spring occurs below the trading range support line on low volume to test for remaining sellers.
If volume is light, the path of least resistance is upward.
Chapter 3: Risk Management and Stop Placement.
Always place your initial stop loss 1 tick below the low of the Spring test.
Risk should not exceed 1.5% of total equity.
`;

const env = new ClientBookEnvironment(sampleText, 'Wyckoff Method', 'Richard Wyckoff');
console.log(env.get_book_info());
console.log(env.search_book('Spring'));
console.log(env.read_pages(1, 1));
console.log(env.take_note('Spring occurs below support on low volume. Place stop 1 tick below low.'));
console.log(env.read_notes());
