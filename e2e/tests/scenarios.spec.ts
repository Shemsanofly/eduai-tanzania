import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * The four processes of the assignment, played by four people in one new school.
 * Each run registers its own school, so runs never depend on what an earlier run left behind.
 */
test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const password = 'Elimu-2026!';
const email = (who: string) => `${who}.${run}@eduai.example`;
const regNo = `T${run}`.toUpperCase();
let codes = { join: '', school: '', link: '' };
const people = {} as Record<'admin' | 'teacher' | 'student' | 'parent', Page>;

const person = async (browser: Browser) => (await browser.newContext()).newPage();
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name, exact: true }).click();
const dialogOf = (page: Page) => page.getByRole('dialog');
const toast = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();

test.afterAll(async () => { await Promise.all(Object.values(people).map((page) => page.context().close())); });

test('Process 4: a school pays, fails twice, and gets AI services only after a verified payment', async ({ browser }) => {
  const page = (people.admin = await person(browser));
  await page.goto('/register?as=school');
  await page.getByLabel('School name').fill(`Kilimani Secondary ${run}`);
  await page.getByLabel('Region').fill('Dodoma');
  await page.getByLabel('Full name').fill('Rehema Msuya');
  await page.getByLabel('Your position').fill('Headteacher');
  await page.getByLabel('Mobile number').fill('0754 123 456');
  await page.getByLabel('Email').fill(email('admin'));
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: 'Hello, Rehema' })).toBeVisible();
  await expect(page.getByText('AI services are off for your school')).toBeVisible();

  await nav(page, 'School');
  const code = (label: string) => page.locator('dl > div').filter({ hasText: label }).locator('code').innerText();
  codes = { ...codes, join: await code('Join code'), school: await code('School code') };

  await nav(page, 'Subscription');
  await expect(page.getByText('no real money is transferred')).toBeVisible();
  await page.getByRole('button', { name: 'Choose School term' }).click();
  await page.getByText('Airtel Money').click();
  await page.getByRole('button', { name: 'Send payment request' }).click();
  await expect(page.getByText('Waiting for payment')).toBeVisible();

  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByRole('heading', { name: /Payment failed/ })).toBeVisible();

  await page.getByRole('button', { name: 'Try the payment again' }).click();
  await page.getByRole('button', { name: 'Send payment request' }).click();
  await page.getByRole('button', { name: 'Pay a wrong amount' }).click();
  await expect(page.getByText('did not match the price').first()).toBeVisible();
  await expect(page.getByText('AI services are on until')).toHaveCount(0);

  await page.getByRole('button', { name: 'Try the payment again' }).click();
  await page.getByRole('button', { name: 'Send payment request' }).click();
  await page.getByRole('button', { name: 'Enter PIN and pay' }).click();
  await expect(page.getByText('AI services are on until')).toBeVisible();

  const receipt = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Receipt/ }).click();
  expect((await receipt).suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.getByRole('row').filter({ hasText: 'Failed' })).toHaveCount(2);
});

test('Process 2: a teacher registers, is approved, uploads material and publishes an AI quiz after correcting it', async ({ browser }) => {
  const page = (people.teacher = await person(browser));
  await page.goto('/register?as=teacher');
  await page.getByLabel('Join code').fill(codes.join);
  await page.getByLabel('Full name').fill('Neema Kessy');
  await page.getByLabel('Email').fill(email('teacher'));
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Subjects').fill('Mathematics');
  await page.getByLabel('Subjects').press('Enter');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: 'Your account waits for approval' })).toBeVisible();

  const admin = people.admin;
  await nav(admin, 'People');
  await admin.getByRole('row').filter({ hasText: 'Neema Kessy' }).getByRole('button', { name: 'Approve' }).click();
  await toast(admin, 'Account approved');

  await signIn(page, 'teacher');
  await nav(page, 'Courses');
  await page.getByRole('button', { name: 'Create course' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Course title').fill('Mathematics');
  await dialog.getByLabel('Subject').fill('Mathematics');
  await dialog.getByLabel('Form').selectOption('2');
  for (const topic of ['Linear equations', 'Pythagoras theorem']) { await dialog.getByLabel('Topics').fill(topic); await dialog.getByLabel('Topics').press('Enter'); }
  await dialog.getByRole('button', { name: 'Create course' }).click();
  await expect(page.getByRole('heading', { name: 'Mathematics', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Add material' }).click();
  await dialog.getByLabel('Type').selectOption('DOCUMENT');
  await dialog.getByLabel('Title').fill('Worksheet: equations');
  await dialog.getByLabel(/^File/).setInputFiles({ name: 'worksheet.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') });
  await dialog.getByRole('button', { name: 'Add material' }).click();
  await expect(page.getByRole('link', { name: /Worksheet: equations/ })).toBeVisible();

  await nav(page, 'AI planner');
  await expect(page.getByText('Demonstration mode.')).toBeVisible();
  await page.getByRole('button', { name: 'Linear equations' }).click();
  await page.getByLabel('Number of questions').fill('3');
  await page.getByRole('button', { name: 'Draft quiz' }).click();
  await expect(page.getByText('not from a live AI model')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0);

  await page.getByLabel('Title').fill('Equations check');
  await nav(page, 'Courses');
  await dialogOf(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Equations check');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await toast(page, 'Draft saved');
  await page.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
  await toast(page, 'Published. Students have been notified.');
  await page.getByRole('button', { name: 'Change due date' }).click();
  await dialogOf(page).getByLabel('Due date and time').fill(`${new Date().getFullYear() + 1}-11-20T15:00`);
  await dialogOf(page).getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Due date changed.');
  await expect(page.getByText(/^Due 20 Nov/)).toBeVisible();

  await nav(page, 'AI planner');
  await page.getByRole('tab', { name: 'Lesson plan' }).click();
  await page.getByRole('button', { name: 'Pythagoras theorem' }).click();
  await page.getByRole('button', { name: 'Draft lesson plan' }).click();
  await expect(page.getByRole('heading', { name: 'Stages of the lesson' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await toast(page, 'Approved');
});

test('Process 1: a student takes the quiz, and sees the study plan only after the teacher approves it', async ({ browser }) => {
  const page = (people.student = await person(browser));
  await page.goto('/register?as=student');
  await page.getByLabel('Join code').fill(codes.join);
  await page.getByLabel('Full name').fill('Tumaini Joseph');
  await page.getByLabel('Registration number').fill(regNo);
  await page.getByLabel('Form').selectOption('2');
  await page.getByLabel('Email').fill(email('student'));
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: 'Hello, Tumaini' })).toBeVisible();

  await nav(page, 'Courses');
  await page.getByRole('link', { name: 'Mathematics' }).click();
  await page.getByRole('button', { name: 'Join course' }).click();
  await expect(page.getByRole('tab', { name: /Quizzes/ })).toBeVisible();
  await failQuiz(page, 'Equations check');
  await expect(page.getByText('Right answer').or(page.getByText('right answers stay hidden')).first()).toBeVisible();
  await expect(page.getByText(/teacher/i).first()).toBeVisible();

  await nav(page, 'Study plans');
  await expect(page.getByRole('checkbox')).toHaveCount(0);

  const teacher = people.teacher;
  await nav(teacher, 'Reviews');
  const plan = teacher.getByRole('article').filter({ hasText: 'Tumaini Joseph' });
  await plan.getByLabel('Message to the student').fill('Tumaini, start with moving the plain numbers. See me on Friday.');
  await plan.getByRole('button', { name: 'Approve and publish' }).click();
  await toast(teacher, 'Study plan published');

  await page.reload();
  await expect(page.getByText('See me on Friday.')).toBeVisible();
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(page.getByText(/study plan/i).first()).toBeVisible();
  await page.keyboard.press('Escape');

  await nav(page, 'AI tutor');
  await expect(page.getByText('Demonstration mode.')).toBeVisible();
  await page.getByLabel('Ask a question').fill('Solve 5x + 10 = 60');
  await page.getByLabel('Ask a question').press('Enter');
  await expect(page.getByText(/x = 10/).first()).toBeVisible();

  await nav(page, 'AI tutor');
  await page.goto('/app/profile');
  codes.link = await page.locator('dl > div').filter({ hasText: 'Parent code' }).locator('code').innerText();
});

test('Process 3: a parent links the student, receives the reviewed alert and writes to the teacher', async ({ browser }) => {
  const page = (people.parent = await person(browser));
  await page.goto('/register?as=parent');
  await page.getByLabel('Full name').fill('Joseph Mbwambo');
  await page.getByLabel('Mobile number').fill('0712 555 010');
  await page.getByLabel('Email').fill(email('parent'));
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText('Connect your first child')).toBeVisible();

  const dialog = page.getByRole('dialog');
  const link = async (code: string) => {
    await dialog.getByLabel('School code').fill(codes.school);
    await dialog.getByLabel('Registration number').fill(regNo);
    await dialog.getByLabel('Parent code').fill(code);
    await dialog.getByRole('button', { name: 'Connect a child' }).click();
  };
  await page.getByRole('button', { name: 'Connect a child' }).first().click();
  await link('WRONG123');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await link(codes.link);
  await expect(page.getByRole('heading', { name: 'Tumaini Joseph' })).toBeVisible();

  // One weak quiz is not a pattern, so the system suggests an alert only after a second one.
  const { teacher, student } = people;
  await nav(teacher, 'AI planner');
  await teacher.getByRole('button', { name: 'Pythagoras theorem' }).click();
  await teacher.getByRole('button', { name: 'Draft quiz' }).click();
  await teacher.getByLabel('Title').fill('Pythagoras check');
  await teacher.getByRole('button', { name: 'Save changes' }).click();
  await toast(teacher, 'Draft saved');
  await teacher.getByRole('button', { name: 'Approve' }).click();
  await teacher.getByRole('button', { name: 'Publish' }).click();
  await dialogOf(teacher).getByRole('button', { name: 'Publish' }).click();
  await toast(teacher, 'Published. Students have been notified.');
  await failQuiz(student, 'Pythagoras check');

  await teacher.goto('/app/reviews?tab=alerts');
  const alert = teacher.getByRole('article').filter({ hasText: 'Tumaini Joseph' });
  await expect(alert).toBeVisible();
  await alert.getByLabel('Text in English').fill('Tumaini needs help with equations. Please call me.');
  await alert.getByRole('button', { name: 'Approve and send' }).click();
  await toast(teacher, 'Alert sent to the parents');

  await page.getByRole('link', { name: 'View report' }).click();
  await expect(page.getByText('Tumaini needs help with equations. Please call me.')).toBeVisible();
  const report = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).first().click();
  expect((await report).suggestedFilename()).toMatch(/\.pdf$/);

  await page.getByRole('button', { name: 'Write to a teacher' }).click();
  await dialog.getByLabel('To', { exact: true }).selectOption({ index: 1 });
  await dialog.getByLabel('Message').fill('Thank you. Can we meet on Friday?');
  await dialog.getByRole('button', { name: 'Send' }).click();
  await expect(page).toHaveURL(/\/app\/messages\//);

  await nav(teacher, 'Messages');
  await teacher.getByRole('link', { name: /Joseph Mbwambo/ }).click();
  await expect(teacher.getByText('Can we meet on Friday?').last()).toBeVisible();
  await teacher.getByLabel('Write a message').fill('Friday at 14:00 is fine.');
  await teacher.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Friday at 14:00 is fine.').last()).toBeVisible({ timeout: 25_000 });
});

test('Process 4, later: AI services stop when the subscription ends, and a renewal brings them back', async () => {
  const { admin, student } = people;
  await nav(admin, 'Subscription');
  await admin.getByRole('button', { name: /end the subscription now/ }).click();
  await expect(admin.getByRole('button', { name: 'Renew subscription' })).toBeVisible();

  await student.goto('/app/tutor');
  await expect(student.getByText('AI services are off for your school')).toBeVisible();
  await nav(student, 'Courses');
  await expect(student.getByRole('link', { name: 'Mathematics' })).toBeVisible();

  await admin.getByRole('button', { name: 'Renew subscription' }).click();
  await admin.getByRole('button', { name: 'Send payment request' }).click();
  await admin.getByRole('button', { name: 'Enter PIN and pay' }).click();
  await expect(admin.getByText('AI services are on until')).toBeVisible();
  await student.goto('/app/tutor');
  await expect(student.getByLabel('Ask a question')).toBeVisible();
});

test('School office: the administrator corrects a name and gives a parent a new password', async ({ browser }) => {
  const { admin } = people;
  await nav(admin, 'People');
  await admin.getByRole('button', { name: 'More actions for Tumaini Joseph' }).click();
  await admin.getByRole('menuitem', { name: 'Correct details' }).click();
  await dialogOf(admin).getByLabel('Full name').fill('Tumaini J. Mbwambo');
  await dialogOf(admin).getByLabel('Form').selectOption('3');
  await dialogOf(admin).getByRole('button', { name: 'Save' }).click();
  await toast(admin, 'Details saved');
  await expect(admin.getByRole('row').filter({ hasText: 'Tumaini J. Mbwambo' }).first()).toContainText('Form 3');

  await admin.getByRole('button', { name: 'More actions for Tumaini J. Mbwambo' }).click();
  await admin.getByRole('menuitem', { name: 'New parent code' }).click();
  await expect(dialogOf(admin).locator('code')).not.toHaveText(codes.link);
  await dialogOf(admin).getByRole('button', { name: 'Close' }).last().click();
  await expect(admin.getByRole('button', { name: 'More actions for Tumaini J. Mbwambo' })).toBeFocused();

  await admin.getByRole('button', { name: 'More actions for Joseph Mbwambo' }).click();
  await expect(admin.getByRole('menuitem')).toHaveCount(1);
  await admin.getByRole('menuitem', { name: 'Reset password' }).click();
  await dialogOf(admin).getByRole('button', { name: 'Reset password' }).click();
  const temporary = await dialogOf(admin).locator('code').innerText();
  const parent = await person(browser);
  await parent.goto('/login');
  await parent.getByLabel('Email').fill(email('parent'));
  await parent.getByLabel('Password', { exact: true }).fill(temporary);
  await parent.locator('form button[type=submit]').click();
  await expect(parent.getByRole('heading', { name: 'Tumaini J. Mbwambo' })).toBeVisible();
  await parent.context().close();
});

/** Answers a quiz wrong on purpose, so there is something to improve. */
async function failQuiz(page: Page, title: string) {
  await page.goto('/app/courses');
  await page.getByRole('link', { name: 'Mathematics' }).click();
  await page.getByRole('tab', { name: /Quizzes/ }).click();
  await page.getByRole('link', { name: `Start: ${title}` }).click();
  await expect(page.getByRole('button', { name: 'Hand in' })).toBeVisible();
  for (const input of await page.locator('main form').getByRole('textbox').all()) await input.fill('999');
  for (const group of await page.locator('main form fieldset').all()) {
    const options = group.getByRole('radio');
    if (await options.count()) await options.last().check();
  }
  const answered = await page.getByText(/answered/).innerText();
  await page.reload();
  await expect(page.getByText(/answered/)).toHaveText(answered);
  await page.getByRole('button', { name: 'Hand in' }).click();
  await dialogOf(page).getByRole('button', { name: 'Hand in' }).click();
  await expect(page).toHaveURL(/\/app\/attempts\//);
}

async function signIn(page: Page, who: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email(who));
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/\/app$/);
}
