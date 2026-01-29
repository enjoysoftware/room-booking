const express = require('express');
const router = express.Router();

const ps = require('@prisma/client');
const prisma = new ps.PrismaClient();

const pnum = 10; // 1ページ当たりの表示数

// ログインのチェック
function check(req, res) {
  if (req.session.login == null) {
    req.session.back = '/events';
    res.redirect('/users/login');
    return true;
  } else {
    return false;
  }
}

// トップページ
router.get('/', (req, res, next) => {
  res.redirect('/events/0');
});

// 予約一覧ページ（ページ番号付き）
router.get('/:page', (req, res, next) => {
  const pg = +req.params.page;
  prisma.event.findMany({
    skip: pg * pnum,
    take: pnum,
    orderBy: [
      { startTime: 'asc' }
    ],
    include: {
      user: true,
    },
  }).then(events => {
    var data = {
      title: '部屋予約一覧',
      login: req.session.login, // Always pass session login status
      content: events,
      page: pg
    };
    res.render('events/index', data);
  });
});

// 予約追加ページ
router.get('/add/new', (req, res, next) => {
  if (check(req, res)) { return; }
  var data = {
    title: '新規予約',
    login: req.session.login,
    event: null,
    error: null
  };
  res.render('events/add', data);
});

// 予約フォームの送信処理
router.post('/add', (req, res, next) => {
  if (check(req, res)) { return; }

  const startTime = new Date(req.body.startTime);
  const endTime = new Date(req.body.endTime);
  const allowRoomSharing = req.body.allowRoomSharing === 'on';

  // 終了時間が開始時間より後かチェック
  if (endTime <= startTime) {
    var data = {
      title: '新規予約',
      login: req.session.login,
      event: req.body,
      error: '終了時間は開始時間より後にしてください。'
    };
    res.render('events/add', data);
    return;
  }

  // 部屋共有不可の場合、重複チェック
  if (!allowRoomSharing) {
    prisma.event.findMany({
      where: {
        AND: [
          { startTime: { lt: endTime } },
          { endTime: { gt: startTime } },
          { allowRoomSharing: false }
        ]
      }
    }).then(overlapping => {
      if (overlapping.length > 0) {
        var data = {
          title: '新規予約',
          login: req.session.login,
          event: req.body,
          error: 'この時間帯は既に予約があり、部屋共有が許可されていません。'
        };
        res.render('events/add', data);
      } else {
        createEvent();
      }
    });
  } else {
    createEvent();
  }

  function createEvent() {
    prisma.event.create({
      data: {
        startTime: startTime,
        endTime: endTime,
        description: req.body.description,
        allowRoomSharing: allowRoomSharing,
        userName: req.session.login.name,
        userId: req.session.login.id
      }
    }).then(() => {
      res.redirect('/events');
    }).catch((err) => {
      var data = {
        title: '新規予約',
        login: req.session.login,
        event: req.body,
        error: '予約の作成に失敗しました。'
      };
      res.render('events/add', data);
    });
  }
});

// 予約編集ページ
router.get('/edit/:id', (req, res, next) => {
  if (check(req, res)) { return; }
  const id = +req.params.id;
  prisma.event.findUnique({
    where: { id: id },
    include: { user: true }
  }).then(event => {
    if (!event) {
      res.redirect('/events');
      return;
    }
    // 自分の予約のみ編集可能
    if (event.userId !== req.session.login.id) {
      res.redirect('/events');
      return;
    }
    var data = {
      title: '予約編集',
      login: req.session.login,
      event: event,
      error: null
    };
    res.render('events/edit', data);
  });
});

// 予約編集処理
router.post('/edit', (req, res, next) => {
  if (check(req, res)) { return; }

  const id = +req.body.id;
  const startTime = new Date(req.body.startTime);
  const endTime = new Date(req.body.endTime);
  const allowRoomSharing = req.body.allowRoomSharing === 'on';

  // 終了時間が開始時間より後かチェック
  if (endTime <= startTime) {
    prisma.event.findUnique({ where: { id: id } }).then(event => {
      var data = {
        title: '予約編集',
        login: req.session.login,
        event: { ...event, ...req.body },
        error: '終了時間は開始時間より後にしてください。'
      };
      res.render('events/edit', data);
    });
    return;
  }

  // 部屋共有不可の場合、重複チェック（自分の予約を除く）
  if (!allowRoomSharing) {
    prisma.event.findMany({
      where: {
        AND: [
          { startTime: { lt: endTime } },
          { endTime: { gt: startTime } },
          { allowRoomSharing: false },
          { id: { not: id } }
        ]
      }
    }).then(overlapping => {
      if (overlapping.length > 0) {
        prisma.event.findUnique({ where: { id: id } }).then(event => {
          var data = {
            title: '予約編集',
            login: req.session.login,
            event: { ...event, ...req.body },
            error: 'この時間帯は既に予約があり、部屋共有が許可されていません。'
          };
          res.render('events/edit', data);
        });
      } else {
        updateEvent();
      }
    });
  } else {
    updateEvent();
  }

  function updateEvent() {
    prisma.event.update({
      where: { id: id },
      data: {
        startTime: startTime,
        endTime: endTime,
        description: req.body.description,
        allowRoomSharing: allowRoomSharing
      }
    }).then(() => {
      res.redirect('/events');
    }).catch((err) => {
      prisma.event.findUnique({ where: { id: id } }).then(event => {
        var data = {
          title: '予約編集',
          login: req.session.login,
          event: { ...event, ...req.body },
          error: '予約の更新に失敗しました。'
        };
        res.render('events/edit', data);
      });
    });
  }
});

// 予約削除確認ページ
router.get('/delete/:id', (req, res, next) => {
  if (check(req, res)) { return; }
  const id = +req.params.id;
  prisma.event.findUnique({
    where: { id: id },
    include: { user: true }
  }).then(event => {
    if (!event) {
      res.redirect('/events');
      return;
    }
    // 自分の予約のみ削除可能
    if (event.userId !== req.session.login.id) {
      res.redirect('/events');
      return;
    }
    var data = {
      title: '予約削除',
      login: req.session.login,
      event: event
    };
    res.render('events/delete', data);
  });
});

// 予約削除処理
router.post('/delete', (req, res, next) => {
  if (check(req, res)) { return; }
  const id = +req.body.id;

  // 自分の予約のみ削除可能
  prisma.event.findUnique({ where: { id: id } }).then(event => {
    if (!event || event.userId !== req.session.login.id) {
      res.redirect('/events');
      return;
    }
    prisma.event.delete({
      where: { id: id }
    }).then(() => {
      res.redirect('/events');
    });
  });
});

// 自分の予約一覧
router.get('/my/:page', (req, res, next) => {
  if (check(req, res)) { return; }
  const pg = +req.params.page;
  prisma.event.findMany({
    where: { userId: req.session.login.id },
    skip: pg * pnum,
    take: pnum,
    orderBy: [
      { startTime: 'asc' }
    ],
    include: {
      user: true,
    },
  }).then(events => {
    var data = {
      title: 'マイ予約一覧',
      login: req.session.login,
      content: events,
      page: pg,
      myOnly: true
    };
    res.render('events/index', data);
  });
});

module.exports = router;
