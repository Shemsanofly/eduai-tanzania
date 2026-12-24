# Four demonstrations

Prepare: follow the installation in the [README](../README.md) and open <http://localhost:5173>. Every password is
`Elimu2026!`. Use two browser windows, one of them private, to be two people at the same time. Each scenario stands alone,
and `e2e/tests/scenarios.spec.ts` plays the same four processes automatically.

## 1. Student learning and AI recommendation

1. Sign in as `student@eduai.example`. The dashboard shows Asha's marks, progress and next work.
2. Open **Courses**, **Mathematics**, then the tab **Quizzes and assignments**. Start *Quiz: Statistics: mean, median and
   mode*. Answer some questions wrong and hand it in.
3. The result appears at once. If another attempt is left, the right answers stay hidden until the last one. A note says that a study plan is **waiting for the teacher**.
   Under **Study plans** it is not visible yet.
4. In the other window sign in as `teacher@eduai.example` and open **Reviews**. Asha's plan shows the evidence behind it.
   Change the message if you like, then choose **Approve and publish**. Reject another student's plan to show that a reason
   is required.
5. Back as Asha: the bell shows a notification, and the plan is under **Study plans**. Complete a step.
6. Open **AI tutor** and ask `Solve 3x + 5 = 20`. Switch the answer language to Kiswahili and ask again. Point out the
   demonstration label.

## 2. Teacher course management

1. Sign in as `teacher@eduai.example` and open **Courses**. Only Grace's own courses are listed.
2. Open **Mathematics** and choose **Add material**. Upload a PDF or write a note.
3. Open **AI planner**, choose a course and a topic, and draft a quiz. There is no Publish button yet.
4. Correct a question, save, choose **Approve**, then **Publish** with a due date. The students of the course are notified.
5. Open the tab **Lesson plan** and draft, edit and approve a plan.
6. Open the assignment *Measure your classroom* and mark a written answer.
7. To show the access rule: copy the address of the course, sign in as `teacher2@eduai.example` and open it. The API refuses.

## 3. Parent monitoring

1. As `teacher@eduai.example` open **Reviews**, tab **Alerts**. Correct the text of one about **Juma Ally** or **Asha Juma**
   and choose **Approve and send**.
2. Sign in as `parent@eduai.example` in the other window. The alert has arrived, with a note that the SMS is simulated.
3. Open the report of a child: marks, work handed in, topics, teacher feedback. Choose **Download PDF**.
4. Choose **Write to a teacher** and send a message. The teacher sees it under **Messages** and answers.
5. To show the link rule: under **My children** choose **Connect a child** and type a wrong parent code. Then disconnect
   Asha and connect her again with school code `MLIMANI`, registration number `S1024/0012` and parent code `ASHA2026`.

## 4. Subscription and payment

1. Sign in as `admin2@eduai.example`. Bahari Secondary School has no subscription, so AI services are off.
2. Open **Subscription** and choose a plan. The yellow note says that payments are simulated. Choose an operator and send the
   payment request.
3. The page plays the part of the phone. Choose **Decline**: the payment fails and AI services stay off.
4. Choose **Try the payment again**, then **Pay a wrong amount**. The payment is refused, because the amount does not match.
5. Try once more and choose **Enter PIN and pay**. The subscription is active, and the receipt can be downloaded. It says
   that the payment was simulated.
6. Choose the button that ends the subscription now, to show expiry, then **Renew subscription**.
