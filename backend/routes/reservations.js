const express = require('express');
const router = express.Router();
const pool = require('../db');
const { isAuthenticated } = require('../middleware/auth');
const { validateReservation } = require('../validation');

router.use(isAuthenticated);

const rrCols = [
  'rr.id', 'rr.customer_id', 'rr.vehicle_id', 'rr.Reservation_Date', 'rr.Start_Date',
  'rr.End_Date', 'rr.Reservation_Status', 'rr.Rental_Date', 'rr.Return_Date',
  'rr.Rental_Fee', 'rr.Rental_Status', 'rr.created_at'
];

async function getRRCols() {
  try {
    await pool.query('SELECT Remaining_Balance FROM reservation_rental LIMIT 1');
    return [...rrCols, 'rr.Remaining_Balance'];
  } catch {
    return rrCols;
  }
}

router.get('/', async (req, res) => {
  try {
    const cols = await getRRCols();
    const { search } = req.query;
    let query = `SELECT ${cols.join(',')}, c.Full_name as CustomerName, c.National_Id as CustomerNationalId,
                 c.Phone as CustomerPhone, v.Plate_Number, v.Brand, v.Model, v.Vehicle_Type,
                 v.Purchase_Price as VehiclePrice
                 FROM reservation_rental rr
                 JOIN customer c ON rr.customer_id = c.id
                 JOIN vehicle v ON rr.vehicle_id = v.id`;
    let params = [];
    if (search && search.trim()) {
      query += ' WHERE c.Full_name LIKE ? OR c.National_Id LIKE ? OR v.Plate_Number LIKE ? OR v.Brand LIKE ? OR v.Model LIKE ?';
      const s = `%${search.trim()}%`;
      params = [s, s, s, s, s];
    }
    query += ' ORDER BY rr.created_at DESC';
    const [rows] = await pool.query(query, params);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const cols = await getRRCols();
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid reservation ID' });
    const [rows] = await pool.query(
      `SELECT ${cols.join(',')}, c.Full_name as CustomerName, c.National_Id as CustomerNationalId,
       c.Phone as CustomerPhone, v.Plate_Number, v.Brand, v.Model, v.Vehicle_Type,
       v.Purchase_Price as VehiclePrice
       FROM reservation_rental rr
       JOIN customer c ON rr.customer_id = c.id
       JOIN vehicle v ON rr.vehicle_id = v.id
       WHERE rr.id = ?`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Reservation not found' });
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const errors = validateReservation(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const { customer_id, vehicle_id, Reservation_Date, Start_Date, End_Date,
            Reservation_Status, Rental_Date, Return_Date, Rental_Fee, Rental_Status } = req.body;

    const [cust] = await pool.query('SELECT id FROM customer WHERE id = ?', [Number(customer_id)]);
    if (cust.length === 0) return res.status(400).json({ message: 'Customer not found' });
    const [veh] = await pool.query('SELECT id, Status, Purchase_Price FROM vehicle WHERE id = ?', [Number(vehicle_id)]);
    if (veh.length === 0) return res.status(400).json({ message: 'Vehicle not found' });

    const rs = Reservation_Status || 'pending';
    const rt = Rental_Status || null;

    if (rt === 'active' && veh[0].Status === 'rented') {
      return res.status(400).json({ message: 'Vehicle is already rented' });
    }

    const [result] = await pool.query(
      `INSERT INTO reservation_rental
       (customer_id, vehicle_id, Reservation_Date, Start_Date, End_Date,
        Reservation_Status, Rental_Date, Return_Date, Rental_Fee, Remaining_Balance, Rental_Status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [Number(customer_id), Number(vehicle_id), Reservation_Date || null, Start_Date, End_Date,
       rs, Rental_Date || null, Return_Date || null, Number(Rental_Fee) || 0, 0, rt]
    );

    if (rt === 'active' || rs === 'confirmed') {
      await pool.query('UPDATE vehicle SET Status = ? WHERE id = ?', ['rented', Number(vehicle_id)]);
    }

    return res.status(201).json({
      message: 'Reservation created',
      id: result.insertId,
      vehicle_status_changed: (rt === 'active' || rs === 'confirmed') ? 'rented' : null
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid reservation ID' });

    const errors = validateReservation(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('; ') });

    const [old] = await pool.query('SELECT * FROM reservation_rental WHERE id = ?', [id]);
    if (old.length === 0) return res.status(404).json({ message: 'Reservation not found' });

    const { customer_id, vehicle_id, Reservation_Date, Start_Date, End_Date,
            Reservation_Status, Rental_Date, Return_Date, Rental_Fee, Rental_Status } = req.body;

    const [cust] = await pool.query('SELECT id FROM customer WHERE id = ?', [Number(customer_id)]);
    if (cust.length === 0) return res.status(400).json({ message: 'Customer not found' });
    const [veh] = await pool.query('SELECT id, Status, Purchase_Price FROM vehicle WHERE id = ?', [Number(vehicle_id)]);
    if (veh.length === 0) return res.status(400).json({ message: 'Vehicle not found' });

    if (Rental_Status === 'active' && veh[0].Status === 'rented' && old[0].Rental_Status !== 'active') {
      return res.status(400).json({ message: 'Vehicle is already rented by another reservation' });
    }

    let remainingBalance = 0;
    let vehicleStatus = null;

    if (Rental_Status === 'returned') {
      const purchasePrice = Number(veh[0].Purchase_Price);
      const rentalFee = Number(Rental_Fee) || 0;
      remainingBalance = Math.max(0, purchasePrice - rentalFee);
      vehicleStatus = 'available';
    }

    if (Rental_Status === 'active' && old[0].Rental_Status !== 'active') {
      vehicleStatus = 'rented';
    }

    if (old[0].Rental_Status === 'active' && Rental_Status !== 'active' && Rental_Status !== 'returned') {
      vehicleStatus = 'available';
    }

    await pool.query(
      `UPDATE reservation_rental SET
       customer_id = ?, vehicle_id = ?, Reservation_Date = ?, Start_Date = ?, End_Date = ?,
       Reservation_Status = ?, Rental_Date = ?, Return_Date = ?, Rental_Fee = ?,
       Remaining_Balance = ?, Rental_Status = ? WHERE id = ?`,
      [Number(customer_id), Number(vehicle_id), Reservation_Date || null, Start_Date, End_Date,
       Reservation_Status, Rental_Date || null, Return_Date || null, Number(Rental_Fee) || 0,
       remainingBalance, Rental_Status, id]
    );

    if (vehicleStatus) {
      await pool.query('UPDATE vehicle SET Status = ? WHERE id = ?', [vehicleStatus, Number(vehicle_id)]);
    }

    const response = { message: 'Reservation updated' };
    if (Rental_Status === 'returned') {
      const purchasePrice = Number(veh[0].Purchase_Price);
      if (remainingBalance === 0) {
        response.payment_status = 'fully_paid';
        response.message = 'Reservation updated. Vehicle fully paid off.';
      } else {
        response.payment_status = 'partial';
        response.remaining_balance = remainingBalance;
        response.message = `Reservation updated. Remaining balance: $${remainingBalance.toLocaleString()}`;
      }
    }
    return res.json(response);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.patch('/:id/rent', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid reservation ID' });

    const [rows] = await pool.query(
      `SELECT rr.*, v.Status as VehicleStatus, v.Purchase_Price
       FROM reservation_rental rr
       JOIN vehicle v ON rr.vehicle_id = v.id
       WHERE rr.id = ?`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Reservation not found' });
    if (rows[0].Rental_Status === 'active') return res.status(400).json({ message: 'Vehicle already rented out' });
    if (rows[0].Rental_Status === 'returned') return res.status(400).json({ message: 'Vehicle already returned' });
    if (rows[0].VehicleStatus === 'rented') return res.status(400).json({ message: 'Vehicle is already rented by another reservation' });

    const rentalDate = req.body.Rental_Date || new Date().toISOString().split('T')[0];

    await pool.query(
      `UPDATE reservation_rental SET Rental_Date = ?, Rental_Status = 'active' WHERE id = ?`,
      [rentalDate, id]
    );
    await pool.query('UPDATE vehicle SET Status = ? WHERE id = ?', ['rented', rows[0].vehicle_id]);

    return res.json({ message: 'Vehicle rented out successfully', Rental_Date: rentalDate, Rental_Status: 'active' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.patch('/:id/return', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid reservation ID' });

    const [rows] = await pool.query(
      `SELECT rr.*, v.Purchase_Price, v.Status as VehicleStatus
       FROM reservation_rental rr
       JOIN vehicle v ON rr.vehicle_id = v.id
       WHERE rr.id = ?`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Reservation not found' });
    if (rows[0].Rental_Status !== 'active') return res.status(400).json({ message: 'Vehicle is not currently rented out' });

    const returnDate = req.body.Return_Date || new Date().toISOString().split('T')[0];
    const purchasePrice = Number(rows[0].Purchase_Price);
    const rentalFee = Number(rows[0].Rental_Fee) || 0;
    const remainingBalance = Math.max(0, purchasePrice - rentalFee);

    await pool.query(
      `UPDATE reservation_rental SET Return_Date = ?, Rental_Status = 'returned', Remaining_Balance = ? WHERE id = ?`,
      [returnDate, remainingBalance, id]
    );
    await pool.query('UPDATE vehicle SET Status = ? WHERE id = ?', ['available', rows[0].vehicle_id]);

    const response = { message: 'Vehicle returned successfully', Return_Date: returnDate, Rental_Status: 'returned', remaining_balance: remainingBalance };
    if (remainingBalance === 0) {
      response.payment_status = 'fully_paid';
    }
    return res.json(response);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) return res.status(400).json({ message: 'Invalid reservation ID' });

    const [rows] = await pool.query('SELECT * FROM reservation_rental WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Reservation not found' });

    if (rows[0].Rental_Status === 'active') {
      await pool.query('UPDATE vehicle SET Status = ? WHERE id = ?', ['available', rows[0].vehicle_id]);
    }
    const [result] = await pool.query('DELETE FROM reservation_rental WHERE id = ?', [id]);
    return res.json({ message: 'Reservation deleted' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
