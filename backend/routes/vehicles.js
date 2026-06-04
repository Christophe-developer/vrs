const express = require('express');
const router = express.Router();
const pool = require('../db');
const { isAuthenticated } = require('../middleware/auth');
const { validateVehicle } = require('../validation');

router.use(isAuthenticated);

router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM vehicle';
    let params = [];
    if (search && search.trim()) {
      query += ' WHERE Plate_Number LIKE ? OR Brand LIKE ? OR Model LIKE ? OR Vehicle_Type LIKE ?';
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
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid vehicle ID' });
    const [rows] = await pool.query('SELECT * FROM vehicle WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Vehicle not found' });
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const errors = validateVehicle(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const { Plate_Number, Brand, Model, Year, Vehicle_Type, Purchase_Price, Status } = req.body;
    const [result] = await pool.query(
      'INSERT INTO vehicle (Plate_Number, Brand, Model, Year, Vehicle_Type, Purchase_Price, Status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [Plate_Number.trim().toUpperCase(), Brand.trim(), Model.trim(), Number(Year), Vehicle_Type ? Vehicle_Type.trim() : null, Number(Purchase_Price) || 0, Status || 'available']
    );
    return res.status(201).json({ message: 'Vehicle created', id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Plate number already exists' });
    }
    return res.status(500).json({ message: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid vehicle ID' });

    const errors = validateVehicle(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const { Plate_Number, Brand, Model, Year, Vehicle_Type, Purchase_Price, Status } = req.body;
    const [result] = await pool.query(
      'UPDATE vehicle SET Plate_Number = ?, Brand = ?, Model = ?, Year = ?, Vehicle_Type = ?, Purchase_Price = ?, Status = ? WHERE id = ?',
      [Plate_Number.trim().toUpperCase(), Brand.trim(), Model.trim(), Number(Year), Vehicle_Type ? Vehicle_Type.trim() : null, Number(Purchase_Price), Status, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Vehicle not found' });
    return res.json({ message: 'Vehicle updated' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Plate number already exists' });
    }
    return res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid vehicle ID' });
    const [result] = await pool.query('DELETE FROM vehicle WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Vehicle not found' });
    return res.json({ message: 'Vehicle deleted' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({ message: 'Cannot delete vehicle with existing reservations' });
    }
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
