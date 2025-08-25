const { Router } = require('express');

const router = Router();

router.get('/', (req, res) => {
  res.json({ message: 'API root' });
});

// Mount feature routers (stubs for now)
router.use('/user', require('../routes/user.routes'));
router.use('/event', require('../routes/event.routes'));
router.use('/event-location', require('../routes/eventLocation.routes'));

module.exports = router;


