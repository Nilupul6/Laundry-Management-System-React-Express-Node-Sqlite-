const isLoggedIn = (req, res, next) => {
  if (req.session && req.session.userId) {
    // User is logged in, proceed to the next function
    next();
  } else {
    // User is not logged in
    return res
      .status(401)
      .send({ message: "Unauthorized! You must be logged in." });
  }
};

const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    // Check if user is logged in first (optional, but good practice)
    if (!req.session || !req.session.userId) {
      return res.status(401).send({ message: "Unauthorized! You must be logged in." });
    }

    if (req.session.role && allowedRoles.includes(req.session.role)) {
      next();
    } else {
      res.status(403).send({ message: "Forbidden! You do not have permission." });
    }
  };
};

module.exports = { isLoggedIn, checkRole };
