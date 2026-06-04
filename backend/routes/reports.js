const express = require('express');
const router = express.Router();
const pool = require('../db');
const { isAuthenticated } = require('../middleware/auth');

router.use(isAuthenticated);

router.get('/', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let balanceCol;
    try {
      await pool.query('SELECT Remaining_Balance FROM reservation_rental LIMIT 1');
      balanceCol = ', rr.Remaining_Balance AS `Remaining Balance`';
    } catch {
      balanceCol = ', NULL AS `Remaining Balance`';
    }
    let query = `
      SELECT
        c.Full_name AS 'Customer Full Name',
        c.National_Id AS 'Customer National ID',
        c.Phone AS 'Customer Phone',
        v.Plate_Number AS 'Vehicle Plate Number',
        v.Brand AS 'Vehicle Brand',
        v.Model AS 'Vehicle Model',
        v.Year AS 'Vehicle Year',
        v.Vehicle_Type AS 'Vehicle Type',
        rr.Reservation_Date AS 'Reservation Date',
        rr.Start_Date AS 'Rental Start Date',
        rr.End_Date AS 'Rental End Date',
        rr.Reservation_Status AS 'Reservation Status',
        rr.Rental_Date AS 'Rental Date',
        rr.Rental_Fee AS 'Rental Fee'${balanceCol},
        rr.Rental_Status AS 'Rental Status'
      FROM reservation_rental rr
      JOIN customer c ON rr.customer_id = c.id
      JOIN vehicle v ON rr.vehicle_id = v.id
      WHERE 1=1`;
    let params = [];
    if (start_date) {
      query += ' AND rr.Start_Date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND rr.End_Date <= ?';
      params.push(end_date);
    }
    query += ' ORDER BY rr.Start_Date DESC';
    const [rows] = await pool.query(query, params);
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get('/daily', async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const [reservations] = await pool.query(
      `SELECT rr.*, c.Full_name AS CustomerName, c.National_Id AS CustomerNationalId,
              c.Phone AS CustomerPhone, v.Plate_Number, v.Brand, v.Model, v.Vehicle_Type,
              v.Purchase_Price AS VehiclePrice
       FROM reservation_rental rr
       JOIN customer c ON rr.customer_id = c.id
       JOIN vehicle v ON rr.vehicle_id = v.id
       WHERE DATE(rr.Reservation_Date) = ? OR DATE(rr.Start_Date) = ? OR DATE(rr.Rental_Date) = ?
       ORDER BY rr.created_at DESC`, [date, date, date]
    );
    const [summary] = await pool.query(
      `SELECT
         COUNT(*) AS total_reservations,
         SUM(CASE WHEN Rental_Status = 'active' THEN 1 ELSE 0 END) AS active_rentals,
         SUM(CASE WHEN Reservation_Status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
         SUM(CASE WHEN Reservation_Status = 'pending' THEN 1 ELSE 0 END) AS pending,
         COALESCE(SUM(Rental_Fee), 0) AS total_fees,
         COALESCE(SUM(CASE WHEN Rental_Status = 'returned' THEN Rental_Fee ELSE 0 END), 0) AS collected_fees
       FROM reservation_rental
       WHERE DATE(Reservation_Date) = ? OR DATE(Start_Date) = ? OR DATE(Rental_Date) = ?`, [date, date, date]
    );
    return res.json({ date, records: reservations, summary: summary[0] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get('/weekly', async (req, res) => {
  try {
    const now = new Date();
    const year = req.query.year || now.getFullYear();
    const week = req.query.week || getWeekNumber(now);
    const [startStr, endStr] = getWeekRange(year, week);
    const [reservations] = await pool.query(
      `SELECT rr.*, c.Full_name AS CustomerName, c.National_Id AS CustomerNationalId,
              c.Phone AS CustomerPhone, v.Plate_Number, v.Brand, v.Model, v.Vehicle_Type,
              v.Purchase_Price AS VehiclePrice
       FROM reservation_rental rr
       JOIN customer c ON rr.customer_id = c.id
       JOIN vehicle v ON rr.vehicle_id = v.id
       WHERE rr.Start_Date >= ? AND rr.End_Date <= ?
       ORDER BY rr.Start_Date ASC`, [startStr, endStr]
    );
    const [dailyBreakdown] = await pool.query(
      `SELECT
         DATE(Start_Date) AS day,
         COUNT(*) AS count,
         COALESCE(SUM(Rental_Fee), 0) AS fees
       FROM reservation_rental
       WHERE Start_Date >= ? AND End_Date <= ?
       GROUP BY DATE(Start_Date)
       ORDER BY day ASC`, [startStr, endStr]
    );
    const [summary] = await pool.query(
      `SELECT
         COUNT(*) AS total_reservations,
         COUNT(DISTINCT customer_id) AS total_customers,
         COUNT(DISTINCT vehicle_id) AS total_vehicles,
         SUM(CASE WHEN Rental_Status = 'active' THEN 1 ELSE 0 END) AS active_rentals,
         COALESCE(SUM(Rental_Fee), 0) AS total_fees
       FROM reservation_rental
       WHERE Start_Date >= ? AND End_Date <= ?`, [startStr, endStr]
    );
    return res.json({
      year: Number(year), week: Number(week),
      start_date: startStr, end_date: endStr,
      records: reservations,
      daily: dailyBreakdown,
      summary: summary[0]
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

function getWeekNumber(d) {
  const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - dayNum + 3);
  const firstThursday = dt.getTime();
  dt.setUTCMonth(0, 1);
  if (dt.getUTCDay() !== 4) {
    dt.setUTCMonth(0, 1 + ((4 - dt.getUTCDay()) + 7) % 7);
  }
  return 1 + Math.ceil((firstThursday - dt.getTime()) / 604800000);
}

function getWeekRange(year, week) {
  const d = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(Date.UTC(year, 0, diff));
  const sunday = new Date(monday);
  sunday.setUTCDate(sunday.getUTCDate() + 6);
  return [monday.toISOString().split('T')[0], sunday.toISOString().split('T')[0]];
}

module.exports = router;
