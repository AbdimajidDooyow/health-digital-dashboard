import { Db, Document, MongoClient } from "mongodb";

declare global {
  var __mongoClientPromise: Promise<MongoClient> | undefined;
}

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is not configured.");
}

const mongoClient = new MongoClient(uri, {
  maxPoolSize: 10,
});

const mongoClientPromise = global.__mongoClientPromise ?? mongoClient.connect();

if (process.env.NODE_ENV !== "production") {
  global.__mongoClientPromise = mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await mongoClientPromise;
  return client.db();
}

export async function getCollection<TDocument extends Document>(
  collectionName: string,
) {
  const db = await getDb();
  return db.collection<TDocument>(collectionName);
}
