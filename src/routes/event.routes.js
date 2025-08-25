const { Router } = require('express');
const auth = require('../middlewares/auth');
const ctrl = require('../controllers/event.controller');

const router = Router();

router.get('/', ctrl.list);
router.get('/:id', ctrl.detail);

router.post('/', auth, ctrl.create);
router.put('/', auth, ctrl.update);
router.delete('/:id', auth, ctrl.remove);

router.post('/:id/enrollment', auth, ctrl.enroll);
router.delete('/:id/enrollment', auth, ctrl.unenroll);
router.get('/:id/participants', ctrl.participants);

module.exports = router;


