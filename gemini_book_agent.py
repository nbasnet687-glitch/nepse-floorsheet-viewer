"""
Autonomous Gemini Book-Reading Agent & Environment for NEPSE Trading Skills Hub
Uses google-genai SDK (gemini-3.8-flash) and pypdf.
"""

import os
import sys
import argparse
from pypdf import PdfReader

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None


class BookEnvironment:
    """Manages the book content and provides tools for the agent."""

    def __init__(self, pdf_path: str):
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(f"PDF file not found at: {pdf_path}")
        self.pdf_path = pdf_path
        self.reader = PdfReader(pdf_path)
        self.total_pages = len(self.reader.pages)
        self.notes = []

    def get_book_info(self) -> str:
        """Returns the total number of pages in the book."""
        return f"The book has {self.total_pages} pages (indexed 1 to {self.total_pages})."

    def read_pages(self, start_page: int, end_page: int) -> str:
        """Reads text from a range of pages (1-indexed, inclusive).

        Keep the range small (e.g., 1-5 pages at a time) to avoid overloading
        memory.
        """
        if start_page < 1 or end_page > self.total_pages or start_page > end_page:
            return f"Error: Invalid page range. Valid pages are 1 to {self.total_pages}."

        # Limit max pages read at once to prevent massive context spikes
        if end_page - start_page > 10:
            end_page = start_page + 10

        text = []
        for i in range(start_page - 1, end_page):
            page_text = self.reader.pages[i].extract_text() or ""
            text.append(f"--- PAGE {i + 1} ---\n{page_text}")
        return "\n".join(text)

    def search_book(self, keyword: str) -> str:
        """Searches the book for a specific keyword and returns matching page numbers."""
        matches = []
        for i, page in enumerate(self.reader.pages):
            text = page.extract_text() or ""
            if keyword.lower() in text.lower():
                matches.append(i + 1)

        if not matches:
            return f"No matches found for '{keyword}'."
        return f"Keyword '{keyword}' found on pages: {matches[:30]}"  # Limit to first 30 matches

    def take_note(self, note: str) -> str:
        """Saves an important finding, summary, or quote to the agent's scratchpad."""
        self.notes.append(note)
        return "Note saved successfully."

    def read_notes(self) -> str:
        """Reads all notes taken so far."""
        if not self.notes:
            return "No notes taken yet."
        return "\n".join(f"{i+1}. {n}" for i, n in enumerate(self.notes))


def run_book_agent(pdf_path: str, user_goal: str, api_key: str = None) -> str:
    """Runs the autonomous Gemini book-reading agent."""
    if genai is None:
        raise ImportError("google-genai is not installed. Please run: pip install google-genai pypdf")

    key = api_key or os.environ.get("GEMINI_API_KEY")
    if not key:
        raise ValueError("GEMINI_API_KEY environment variable or argument is required.")

    # Initialize book environment
    book_env = BookEnvironment(pdf_path)

    # Initialize Gemini client
    client = genai.Client(api_key=key)

    # Define tools available to the agent
    tools = [
        book_env.get_book_info,
        book_env.read_pages,
        book_env.search_book,
        book_env.take_note,
        book_env.read_notes,
    ]

    system_instruction = (
        "You are an autonomous book-reading agent for the NEPSE Trading Skills Hub. You do not have the book in memory initially. "
        "To fulfill the user's request, strategically use your tools: "
        "1. Check the book info and read the first few pages (Table of Contents/Introduction). "
        "2. Search for relevant keywords (e.g. accumulation, breakout, stop loss, volume, support, resistance) or read chapters sequentially. "
        "3. Use `take_note` to keep track of key trading rules, formulas, Wyckoff laws, risk parameters, or chart setups as you go. "
        "4. Once you have gathered enough information, provide a comprehensive final answer with actionable trading rules."
    )

    target_model = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash")
    chat = client.chats.create(
        model=target_model,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=tools,
            temperature=0.2,
        ),
    )

    print(f"Goal: {user_goal}")
    print(f"Book: {pdf_path} ({book_env.total_pages} pages)")
    print("Agent is strategically reading and analyzing the book...")
    response = chat.send_message(user_goal)
    return response.text


def main():
    parser = argparse.ArgumentParser(description="Autonomous Gemini Book-Reading Agent")
    parser.add_argument("--pdf", required=True, help="Path to PDF book file")
    parser.add_argument("--goal", default="Extract all core trading setups, risk management rules, and entry/exit criteria.", help="User goal or analysis instruction")
    parser.add_argument("--key", help="Gemini API Key (optional, defaults to GEMINI_API_KEY env var)")

    args = parser.parse_args()

    try:
        answer = run_book_agent(args.pdf, args.goal, args.key)
        print("\n--- Final Answer ---")
        print(answer)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
