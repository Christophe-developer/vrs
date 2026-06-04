CREATE DATABASE IF NOT EXISTS vrs;
USE vrs;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  Username VARCHAR(50) NOT NULL UNIQUE,
  Password VARCHAR(255) NOT NULL,
  Role ENUM('admin','staff') DEFAULT 'staff',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer (
  id INT AUTO_INCREMENT PRIMARY KEY,
  Full_name VARCHAR(100) NOT NULL,
  National_Id VARCHAR(50) NOT NULL UNIQUE,
  Phone VARCHAR(20) NOT NULL,
  Email VARCHAR(100),
  Address TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle (
  id INT AUTO_INCREMENT PRIMARY KEY,
  Plate_Number VARCHAR(20) NOT NULL UNIQUE,
  Brand VARCHAR(50) NOT NULL,
  Model VARCHAR(50) NOT NULL,
  Year INT NOT NULL,
  Vehicle_Type VARCHAR(50),
  Purchase_Price DECIMAL(12,2) DEFAULT 0,
  Status ENUM('available','rented','maintenance') DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reservation_rental (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  Reservation_Date DATE,
  Start_Date DATE NOT NULL,
  End_Date DATE NOT NULL,
  Reservation_Status ENUM('pending','confirmed','cancelled','completed') DEFAULT 'pending',
  Rental_Date DATE,
  Return_Date DATE,
  Rental_Fee DECIMAL(12,2) DEFAULT 0,
  Remaining_Balance DECIMAL(12,2) DEFAULT NULL,
  Rental_Status ENUM('active','returned','overdue') DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customer(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicle(id) ON DELETE CASCADE
);

-- Default users are seeded via: cd backend && npm run seed
-- Run the seed script after importing this schema to create hashed passwords

-- Migration: Add Remaining_Balance column if upgrading existing database
-- ALTER TABLE reservation_rental ADD COLUMN Remaining_Balance DECIMAL(12,2) DEFAULT NULL AFTER Rental_Fee;
