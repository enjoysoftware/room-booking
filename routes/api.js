var express = require('express');
var router = express.Router();

const ps = require('@prisma/client');
const prisma = new ps.PrismaClient();

// ログインチェックの関数
function check(req, res) {
  if (req.session.login == undefined) {
    req.session.back = '/';
    return true;
  } else {
    return false;
  }
}

// ログインチェック
router.get('/check', function(req, res, next) {
  if (check(req, res)) {
    res.json({ result: false });
  } else {
    res.json({ result: req.session.login.name });
  }
});

// 全予約データ取得
router.get('/all', (req, res, next) => {
  prisma.event.findMany({
    orderBy: [
      { startTime: 'asc' }
    ],
    include: {
      user: true
    }
  }).then(events => {
    res.json(events);
  });
});

// 自分の予約データ取得
router.get('/my', (req, res, next) => {
  if (check(req, res)) {
    res.json({});
    return;
  }
  prisma.event.findMany({
    where: { userId: +req.session.login.id },
    orderBy: [
      { startTime: 'asc' }
    ],
    include: {
      user: true
    }
  }).then(events => {
    res.json(events);
  });
});

// 指定IDの予約取得
router.get('/event/:id', (req, res, next) => {
  prisma.event.findUnique({
    where: { id: +req.params.id },
    include: {
      user: true
    }
  }).then(event => {
    res.json(event);
  });
});

// 予約新規作成
router.post('/add', (req, res, next) => {
  if (check(req, res)) {
    res.json({});
    return;
  }
  prisma.event.create({
    data: {
      startTime: new Date(req.body.startTime),
      endTime: new Date(req.body.endTime),
      description: req.body.description,
      allowRoomSharing: req.body.allowRoomSharing === 'true' || req.body.allowRoomSharing === true,
      userName: req.session.login.name,
      userId: req.session.login.id
    }
  }).then(event => {
    res.json(event);
  });
});

// 予約更新
router.post('/event/edit', (req, res, next) => {
  if (check(req, res)) {
    res.json({});
    return;
  }
  prisma.event.update({
    where: { id: +req.body.id },
    data: {
      startTime: new Date(req.body.startTime),
      endTime: new Date(req.body.endTime),
      description: req.body.description,
      allowRoomSharing: req.body.allowRoomSharing === 'true' || req.body.allowRoomSharing === true
    }
  }).then(event => {
    res.json(event);
  });
});

// 予約削除
router.post('/event/delete', (req, res, next) => {
  if (check(req, res)) {
    res.json({});
    return;
  }
  prisma.event.delete({
    where: { id: +req.body.id }
  }).then(() => {
    res.json({ success: true });
  });
});

// 時間帯の重複チェック
router.post('/check-overlap', (req, res, next) => {
  if (check(req, res)) {
    res.json({});
    return;
  }
  const startTime = new Date(req.body.startTime);
  const endTime = new Date(req.body.endTime);
  const excludeId = req.body.excludeId ? +req.body.excludeId : null;

  prisma.event.findMany({
    where: {
      AND: [
        { startTime: { lt: endTime } },
        { endTime: { gt: startTime } },
        { allowRoomSharing: false },
        excludeId ? { id: { not: excludeId } } : {}
      ]
    }
  }).then(events => {
    res.json({ hasOverlap: events.length > 0, events: events });
  });
});

// 現在利用中のイベントを取得
router.get('/availability', async (req, res, next) => {
  try {
    const now = new Date();
    const currentEvent = await prisma.event.findFirst({
      where: {
        startTime: { lte: now },
        endTime: { gte: now }
      }
    });
    res.json(currentEvent);
  } catch (error) {
    console.error("Error fetching current event for API:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
