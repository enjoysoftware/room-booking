const express = require('express');
const router = express.Router();

const ps = require('@prisma/client');
const prisma = new ps.PrismaClient();




router.get('/find',(req, res, next)=> {
  const name = req.query.name;
  const mail = req.query.mail;
  prisma.user.findMany({
    where: {
      OR: [
        { name: { contains: name }},
        { mail: { contains: mail }}
      ]
    }
  }).then(usrs => {
    var data = {
      title: 'Users/Find',
      content: usrs
    }
    res.render('users/index', data);
  });   
});
router.get('/add',(req, res, next)=> {
  const data = {
    title:'ユーザー登録'
  }
  res.render('users/Add', data);
});

router.post('/add',(req, res, next)=> {
  prisma.user.create({
    data:{
      name: req.body.name,
      pass: req.body.pass,
      mail: req.body.mail
    }
  })
  .then((usr)=> {
    req.session.login = usr;
    res.redirect('/');
  });
});
router.get('/edit/:id', (req, res, next)=>{
  const id = req.params.id;
  prisma.user.findUnique(
    { where:{ id:+id }}
  ).then(usr=>{
    const data = {
      title:'Users/Edit',
      user:usr
    };
    res.render('users/edit', data) ;   
  });
});

router.post('/edit', (req, res, next)=>{
  const {id, name, pass, mail} = req.body;
  prisma.user.update({
    where:{ id: +id },
    data:{
      name:name,
      mail:mail,
      pass:pass
    }
  }).then(()=>{
    res.redirect('/');
  });
});
router.get('/delete/:id',(req, res, next)=> {
  const id = req.params.id;
  prisma.user.findUnique(
    { where:{ id:+id }}
  ).then(usr=>{
    const data = {
      title:'Users/Delete',
      user:usr
    };
    res.render('users/delete', data) ;   
  });
});

router.post('/delete',(req, res, next)=> {
  prisma.user.delete({
    where:{id:+req.body.id}
  }).then(()=> {
    res.redirect('/');
  });
});

//ここから追加
router.get('/login', (req, res, next) => {
  var data = {
     title:'ログイン',
     content:'名前とパスワードを入力下さい。'
  }
  res.render('users/login', data);
});

router.post('/login', (req, res, next) => {
  prisma.user.findMany({
    where:{
      name:req.body.name,
      pass:req.body.pass,
    }
  }).then(usr=>{
    if (usr != null && usr[0] != null) {
      req.session.login = usr[0];
      let back = req.session.back;
      if (back == null){
        back = '/';
      }
      res.redirect(back);
    } else {
      var data = {
        title:'ログイン',
        content:'名前かパスワードに問題があります。再度入力下さい。'
      }
      res.render('users/login', data);
    }
  })
});

// ログアウト
router.get('/logout', (req, res, next) => {
  req.session.login = null;
  res.redirect('/');
});

module.exports = router;

