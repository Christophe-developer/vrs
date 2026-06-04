const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');

router.post('/login', async (req, res) => {
  try {
    const { Username, Password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE Username = ?', [Username]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    const user = rows[0];
    let passwordMatch = false;
    if (user.Password.startsWith('$2')) {
      passwordMatch = await bcrypt.compare(Password, user.Password);
    } else {
      passwordMatch = Password === user.Password;
      if (passwordMatch) {
        const hashed = await bcrypt.hash(Password, 10);
        await pool.query('UPDATE users SET Password = ? WHERE id = ?', [hashed, user.id]);
      }
    }
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }
    req.session.user = {
      id: user.id,
      Username: user.Username,
      Role: user.Role
    };
    return res.json({ message: 'Login successful', user: req.session.user });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

const { isAuthenticated, isAdmin } = require('../middleware/auth');

router.get('/', isAuthenticated, isAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, Username, Role, created_at FROM users');
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', isAuthenticated, isAdmin, async (req, res) => {
  try {
    const { Username, Password, Role } = req.body;
    if (!Username || !Password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }
    const hashedPassword = await bcrypt.hash(Password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (Username, Password, Role) VALUES (?, ?, ?)',
      [Username, hashedPassword, Role || 'staff']
    );
    return res.status(201).json({ message: 'User created', id: result.insertId });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.put('/:id', isAuthenticated, isAdmin, async (req, res) => {
  try {
    const { Username, Password, Role } = req.body;
    let query = 'UPDATE users SET Username = ?, Role = ?';
    let params = [Username, Role];
    if (Password) {
      const hashedPassword = await bcrypt.hash(Password, 10);
      query += ', Password = ?';
      params.push(hashedPassword);
    }
    query += ' WHERE id = ?';
    params.push(req.params.id);
    await pool.query(query, params);
    return res.json({ message: 'User updated' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', isAuthenticated, isAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    return res.json({ message: 'User deleted' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
