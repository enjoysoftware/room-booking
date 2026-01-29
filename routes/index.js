var express = require('express');
var router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const pnum = 10; // 1ページ当たりの表示数

/* GET home page. */
router.get('/', async (req, res, next) => {
  try {
    const events = await prisma.event.findMany({
      where: {
        startTime: {
          gte: new Date() // Get events from now onwards
        }
      },
      take: 3, // Only take the next 3
      orderBy: [
        { startTime: 'asc' }
      ],
      include: {
        user: true,
      },
    });

    res.render('index', { 
      title: '部屋予約システム', 
      login: req.session.login,
      content: events
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
