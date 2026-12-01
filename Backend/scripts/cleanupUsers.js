// scripts/cleanupUsers.js
// SAFE cleanup of existing users (and their saved favorite cities) so you can
// start fresh with email-verified registration.
//
//   npm run cleanup:users               -> dry run: only shows what WOULD be deleted
//   npm run cleanup:users -- --delete   -> asks you to type a confirmation phrase,
//                                          then deletes
//
// Nothing is ever deleted without typing the exact confirmation phrase.
// Back up your database first (e.g. Atlas snapshot) if you may need the data.

require('dotenv').config();

const readline = require('readline');
const mongoose = require('mongoose');
const User = require('../models/User');
const Favorite = require('../models/Favorite');

const CONFIRM_PHRASE = 'DELETE ALL USERS';

const ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });

const run = async () => {
  if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI is not set.');
    process.exit(1);
  }

  const wantsDelete = process.argv.includes('--delete');

  await mongoose.connect(process.env.MONGO_URI);
  const dbName = mongoose.connection.name;
  const host = mongoose.connection.host;

  const userCount = await User.countDocuments();
  const verifiedCount = await User.countDocuments({ isEmailVerified: true });
  const favoriteCount = await Favorite.countDocuments();

  console.log(`\nDatabase: ${dbName} (${host})`);
  console.log(`Users: ${userCount} (verified: ${verifiedCount})`);
  console.log(`Saved favorite cities: ${favoriteCount}`);

  if (!wantsDelete) {
    console.log('\nDry run only — nothing was deleted.');
    console.log('To delete, run: npm run cleanup:users -- --delete');
    return;
  }

  if (userCount === 0 && favoriteCount === 0) {
    console.log('\nNothing to delete.');
    return;
  }

  if (!process.stdin.isTTY) {
    console.error('\n❌ Confirmation needs an interactive terminal. Nothing was deleted.');
    process.exitCode = 1;
    return;
  }

  console.log('\n⚠️  This permanently deletes ALL users and ALL favorites listed above.');
  const answer = await ask(`Type "${CONFIRM_PHRASE}" to continue (anything else cancels): `);

  if (answer.trim() !== CONFIRM_PHRASE) {
    console.log('Cancelled. Nothing was deleted.');
    return;
  }

  const favorites = await Favorite.deleteMany({});
  const users = await User.deleteMany({});
  console.log(`\n✅ Deleted ${users.deletedCount} users and ${favorites.deletedCount} favorites.`);
};

run()
  .catch((error) => {
    console.error('❌ Cleanup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
