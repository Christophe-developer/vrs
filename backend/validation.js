function isValidDate(d) {
  return d && !isNaN(new Date(d).getTime());
}

function validateCustomer(body) {
  const errors = [];
  if (!body.Full_name || body.Full_name.trim().length < 2)
    errors.push('Full name must be at least 2 characters');
  if (body.Full_name && body.Full_name.trim().length > 100)
    errors.push('Full name must not exceed 100 characters');
  if (!body.National_Id || body.National_Id.trim().length < 3)
    errors.push('National ID must be at least 3 characters');
  if (body.National_Id && body.National_Id.trim().length > 50)
    errors.push('National ID must not exceed 50 characters');
  if (!body.Phone || body.Phone.trim().length < 7)
    errors.push('Phone number must be at least 7 characters');
  if (body.Phone && body.Phone.replace(/[\s\-+()]/g, '').length > 12)
    errors.push('Phone number must not exceed 12 digits');
  if (!body.Phone || !/^[\d\-+() ]{7,20}$/.test(body.Phone))
    errors.push('Invalid phone number format');
  if (body.Email && body.Email.length > 100)
    errors.push('Email must not exceed 100 characters');
  if (body.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.Email))
    errors.push('Invalid email format');
  if (body.Address && body.Address.length > 255)
    errors.push('Address must not exceed 255 characters');
  return errors;
}

function validateVehicle(body) {
  const errors = [];
  if (!body.Plate_Number || body.Plate_Number.trim().length < 2)
    errors.push('Plate number must be at least 2 characters');
  if (body.Plate_Number && body.Plate_Number.trim().length > 20)
    errors.push('Plate number must not exceed 20 characters');
  if (!body.Brand || body.Brand.trim().length < 1)
    errors.push('Brand is required');
  if (body.Brand && body.Brand.trim().length > 50)
    errors.push('Brand must not exceed 50 characters');
  if (!body.Model || body.Model.trim().length < 1)
    errors.push('Model is required');
  if (body.Model && body.Model.trim().length > 50)
    errors.push('Model must not exceed 50 characters');
  const year = Number(body.Year);
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1)
    errors.push(`Year must be between 1900 and ${new Date().getFullYear() + 1}`);
  if (body.Vehicle_Type && body.Vehicle_Type.length > 50)
    errors.push('Vehicle type must not exceed 50 characters');
  const price = Number(body.Purchase_Price);
  if (body.Purchase_Price !== undefined && body.Purchase_Price !== '' && (isNaN(price) || price < 0))
    errors.push('Purchase price must be a non-negative number');
  if (price > 999999999.99)
    errors.push('Purchase price is too high');
  if (body.Status && !['available', 'rented', 'maintenance'].includes(body.Status))
    errors.push('Status must be available, rented, or maintenance');
  return errors;
}

function validateReservation(body, pool) {
  const errors = [];
  const cid = Number(body.customer_id);
  const vid = Number(body.vehicle_id);
  if (!cid || !Number.isInteger(cid) || cid < 1)
    errors.push('Valid customer ID is required');
  if (!vid || !Number.isInteger(vid) || vid < 1)
    errors.push('Valid vehicle ID is required');

  if (!body.Start_Date || !isValidDate(body.Start_Date))
    errors.push('Valid start date is required');
  if (body.Start_Date && new Date(body.Start_Date) < new Date(new Date().toDateString()))
    errors.push('Start date cannot be in the past');
  if (!body.End_Date || !isValidDate(body.End_Date))
    errors.push('Valid end date is required');
  if (body.End_Date && new Date(body.End_Date) < new Date(new Date().toDateString()))
    errors.push('End date cannot be in the past');
  if (isValidDate(body.Start_Date) && isValidDate(body.End_Date) && new Date(body.Start_Date) > new Date(body.End_Date))
    errors.push('Start date must be before end date');

  if (body.Reservation_Status && !['pending', 'confirmed', 'cancelled', 'completed'].includes(body.Reservation_Status))
    errors.push('Invalid reservation status');
  if (body.Rental_Status && !['active', 'returned', 'overdue'].includes(body.Rental_Status))
    errors.push('Invalid rental status');
  const fee = Number(body.Rental_Fee);
  if (body.Rental_Fee !== undefined && body.Rental_Fee !== '' && (isNaN(fee) || fee < 0))
    errors.push('Rental fee must be a non-negative number');
  if (fee > 999999999.99)
    errors.push('Rental fee is too high');
  return errors;
}

module.exports = { validateCustomer, validateVehicle, validateReservation };
