const bcrypt = require('bcryptjs');
const pool = require('./db');

async function seed() {
  try {
    const users = [
      { username: 'admin', password: 'admin123', role: 'admin' },
      { username: 'staff', password: 'staff123', role: 'staff' }
    ];

    for (const user of users) {
      const [existing] = await pool.query('SELECT id FROM users WHERE Username = ?', [user.username]);
      if (existing.length === 0) {
        const hashed = await bcrypt.hash(user.password, 10);
        await pool.query(
          'INSERT INTO users (Username, Password, Role) VALUES (?, ?, ?)',
          [user.username, hashed, user.role]
        );
        console.log(`User '${user.username}' created with hashed password`);
      } else {
        const hashed = await bcrypt.hash(user.password, 10);
        await pool.query('UPDATE users SET Password = ? WHERE Username = ?', [hashed, user.username]);
        console.log(`User '${user.username}' password updated to hashed`);
      }
    }

    console.log('Seed completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
}

seed();
