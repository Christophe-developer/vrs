const isAuthenticated = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();
  }
  return res.status(401).json({ message: 'Unauthorized. Please login.' });
};

const isAdmin = (req, res, next) => {
  if (req.session && req.session.user && req.session.user.Role === 'admin') {
    return next();
  }
  return res.status(403).json({ message: 'Forbidden. Admin access required.' });
};

module.exports = { isAuthenticated, isAdmin };
