import { type Database, q } from './routes.js'
export async function seed(database: Database) {
  await database.transact(async (db) => {
    if (await db.find(q`select id from store_profiles`))
      throw Error('Refusing to seed a configured store.')
    await db.insert('store_profiles', {
      nameEn: 'Shelfwise Demo',
      nameKm: 'បណ្ណាគារ',
      businessHours: '08:00-20:00',
    })
    for (const [i, role] of ['admin', 'manager', 'cashier', 'manager'].entries()) {
      const a = await db.insert('employees', {
        employeeCode: 'DEV-' + (i + 1),
        displayName: ['Dara', 'Sokha', 'Reaksa', 'Sreypov'][i],
      })
      await db.insert('staff_accounts', {
        employeeId: a.id,
        username: a.displayName.toLowerCase(),
        role,
      })
    }
    await db.insert('categories', { name: 'Literature' })
    await db.insert('book_languages', { name: 'Khmer', code: 'km' })
    await db.insert('location_labels', { name: 'A-02', area: 'shelf' })
    await db.insert('location_labels', { name: 'S-04', area: 'storage' })
  })
}
