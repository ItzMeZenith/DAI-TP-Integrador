const { Router } = require('express');
const auth = require('../middlewares/auth');
const ctrl = require('../controllers/eventLocation.controller');

const router = Router();

router.use(auth);

router.get('/', ctrl.listMine);
router.get('/:id', ctrl.getOne);
router.post('/', ctrl.create);
router.put('/', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;


