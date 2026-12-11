import mongoose from 'mongoose';

let memoryServer: { stop: () => Promise<boolean | void>; getUri: () => string } | null = null;

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/excaliboard';
  const useMemoryFallback = process.env.USE_IN_MEMORY_DB !== 'false';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    console.log(`[db] Connected to MongoDB at ${uri}`);
  } catch (err) {
    if (!useMemoryFallback) {
      throw err;
    }
    console.warn('[db] Local MongoDB not reachable, starting mongodb-memory-server fallback...');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServer = mongod;
    const memUri = mongod.getUri();
    await mongoose.connect(memUri);
    console.log(`[db] Connected to in-memory MongoDB at ${memUri}`);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
