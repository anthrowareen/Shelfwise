import type { Database } from './db.js'
import { open } from './modules/opening.js'

const titles: [string, string, string, number, string][] = [
  ['Atomic Habits', 'James Clear', 'Self-help', 48, '16.99'],
  ['The Great Gatsby', 'F. Scott Fitzgerald', 'Fiction', 4, '12.50'],
  ['The Psychology of Money', 'Morgan Housel', 'Finance', 32, '18.00'],
  ['Dune', 'Frank Herbert', 'Science fiction', 0, '15.99'],
  ['The Alchemist', 'Paulo Coelho', 'Fiction', 24, '14.50'],
  ['The Midnight Library', 'Matt Haig', 'Fiction', 3, '16.00'],
  ['Sapiens', 'Yuval Noah Harari', 'History', 56, '21.99'],
  ['Deep Work', 'Cal Newport', 'Self-help', 18, '17.00'],
  ['ទុំទាវ', 'ព្រះបទុមត្ថេរ សោម', 'Literature', 42, '4.50'],
  ['Little Women', 'Louisa May Alcott', 'Literature', 33, '11.50'],
  ['The Hobbit', 'J.R.R. Tolkien', 'Fantasy', 0, '14.95'],
  ['The Art of War', 'Sun Tzu', 'History', 7, '9.95'],
  ['The Little Prince', 'Antoine de Saint-Exupéry', 'Fiction', 29, '12.00'],
  ['Educated', 'Tara Westover', 'Biography', 22, '17.50'],
  ['Emma', 'Jane Austen', 'Literature', 1, '10.99'],
  ['The Book Thief', 'Markus Zusak', 'Fiction', 12, '13.50'],
  ['The Time Machine', 'H. G. Wells', 'Science fiction', 0, '9.50'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman', 'Psychology', 35, '19.90'],
  ['The Old Man and the Sea', 'Ernest Hemingway', 'Fiction', 50, '11.00'],
  ['The Odyssey', 'Homer', 'Literature', 11, '16.50'],
  ['The Secret Garden', 'Frances Hodgson Burnett', 'Fiction', 26, '9.95'],
  ['Ikigai', 'Héctor García', 'Self-help', 2, '14.99'],
  ['Jane Eyre', 'Charlotte Brontë', 'Literature', 31, '11.50'],
  ['A Brief History of Time', 'Stephen Hawking', 'Science', 15, '18.75'],
]

export async function sampleCatalog(database: Database) {
  await database.transact(async (db) => {
    db.actor = { id: 1, role: 'admin' }
    const english = await db.insert('book_languages', { name: 'English', code: 'en' })
    const categories = new Map([['Literature', 1]])
    for (const [title, author, category, quantity, priceUsd] of titles) {
      if (!categories.has(category))
        categories.set(category, (await db.insert('categories', { name: category })).id)
      const credit = await db.insert('authors', { name: author })
      await open(
        db,
        await db.record('opening'),
        {
          title,
          authorIds: [credit.id],
          categoryId: categories.get(category),
          languageId: title === 'ទុំទាវ' ? 1 : english.id,
          minimumQty: 5,
          shelfLabelId: 1,
          storageLabelId: 2,
          format: 'Paperback',
          quantity,
          priceUsd,
          unitCostUsd: '3.00000000',
        },
        false,
      )
    }
    for (const [name, address] of [
      ['Mekong Books', 'Phnom Penh'],
      ['Lotus Distribution', 'Siem Reap'],
      ['Tonle Publishing', 'Battambang'],
    ]) {
      await db.insert('suppliers', {
        name,
        address,
        supplierCode: 'SUP-00' + (address === 'Phnom Penh' ? 1 : address === 'Siem Reap' ? 2 : 3),
      })
    }
  })
}
