const express = require('express');
const router = express.Router();
const pool = require('../db');
const { isAuthenticated } = require('../middleware/auth');
const { validateCustomer } = require('../validation');

router.use(isAuthenticated);

router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM customer';
    let params = [];
    if (search && search.trim()) {
      query += ' WHERE Full_name LIKE ? OR National_Id LIKE ? OR Phone LIKE ? OR Email LIKE ?';
      const s = `%${search.trim()}%`;
      params = [s, s, s, s];
    }
    query += ' ORDER BY created_at DESC';
    const [rows] = await pool.query(query, params);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid customer ID' });
    const [rows] = await pool.query('SELECT * FROM customer WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Customer not found' });
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const errors = validateCustomer(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const { Full_name, National_Id, Phone, Email, Address } = req.body;
    const [result] = await pool.query(
      'INSERT INTO customer (Full_name, National_Id, Phone, Email, Address) VALUES (?, ?, ?, ?, ?)',
      [Full_name.trim(), National_Id.trim(), Phone.trim(), Email ? Email.trim() : null, Address ? Address.trim() : null]
    );
    return res.status(201).json({ message: 'Customer created', id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'National ID already exists' });
    }
    return res.status(500).json({ message: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid customer ID' });

    const errors = validateCustomer(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const { Full_name, National_Id, Phone, Email, Address } = req.body;
    const [result] = await pool.query(
      'UPDATE customer SET Full_name = ?, National_Id = ?, Phone = ?, Email = ?, Address = ? WHERE id = ?',
      [Full_name.trim(), National_Id.trim(), Phone.trim(), Email ? Email.trim() : null, Address ? Address.trim() : null, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Customer not found' });
    return res.json({ message: 'Customer updated' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'National ID already exists' });
    }
    return res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid customer ID' });
    const [result] = await pool.query('DELETE FROM customer WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Customer not found' });
    return res.json({ message: 'Customer deleted' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({ message: 'Cannot delete customer with existing reservations' });
    }
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
