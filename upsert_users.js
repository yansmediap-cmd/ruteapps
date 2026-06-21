import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const client = new MongoClient(uri);

async function upsert(email, password, role, fullName) {
  const hash = await bcrypt.hash(password, 10);
  const db = client.db('ruteapps');
  const col = db.collection('profiles');
  const existing = await col.findOne({ email });
  if (existing) {
    await col.updateOne({ email }, { $set: { password: hash, role, full_name: fullName, updated_at: new Date() } });
    console.log(`Updated ${email}`);
  } else {
    await col.insertOne({
      id: uuidv4(),
      email,
      password: hash,
      role,
      full_name: fullName,
      created_at: new Date(),
      updated_at: new Date(),
    });
    console.log(`Created ${email}`);
  }
}

async function main() {
  await client.connect();
  await upsert('admin@hondababel.id', 'admin123', 'admin', 'Administrator');
  await upsert('viewer@hondababel.id', 'viewer123', 'viewer', 'Viewer User');
  await client.close();
}

main().catch(err => { console.error(err); process.exit(1); });
