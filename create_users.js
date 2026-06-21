const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

async function run() {
  const client = new MongoClient('mongodb://localhost:27017');
  await client.connect();
  const db = client.db('ruteapps');

  const users = [
    { email: 'admin@hondababel.id', pass: 'admin123', role: 'admin', name: 'Admin' },
    { email: 'viewer@hondababel.id', pass: 'viewer123', role: 'viewer', name: 'Viewer' }
  ];

  for (const u of users) {
    const existing = await db.collection('profiles').findOne({ email: u.email });
    if (!existing) {
      const password = await bcrypt.hash(u.pass, 10);
      await db.collection('profiles').insertOne({
        id: uuidv4(),
        email: u.email,
        password,
        full_name: u.name,
        role: u.role,
        created_at: new Date(),
        updated_at: new Date()
      });
      console.log('Created user:', u.email);
    } else {
      console.log('User exists:', u.email);
    }
  }

  await client.close();
}
run().catch(console.error);
