import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { QuestionInput } from '@/components/Questions';
import { RichText } from '@/components/RichText';
import { PasswordInput } from '@/components/ui';
import { AttemptResult } from '@/pages/student';

describe('RichText', () => {
  it('shows steps as a list and bold text, and never runs markup from an answer', () => {
    const { container } = render(<RichText text={'Look:\n1. Move the **5**\n2. Divide\n<img src=x onerror=alert(1)>'} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelector('strong')).toHaveTextContent('5');
    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('<img src=x');
  });
});

describe('PasswordInput', () => {
  it('hides the password until its owner asks to see it, and never sends the form by itself', async () => {
    let sent = 0;
    render(<form onSubmit={() => { sent += 1; }}><PasswordInput name="password" label="Password" /></form>);
    const field = screen.getByLabelText('Password');
    await userEvent.type(field, 'Elimu2026!');
    expect(field).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    expect(field).toHaveValue('Elimu2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
    expect(sent).toBe(0);
  });
});

describe('QuestionInput', () => {
  const Asked = ({ type }: { type: 'MULTIPLE_CHOICE' | 'NUMERIC' }) => {
    const [value, setValue] = useState('');
    return <><QuestionInput number={1} value={value} onChange={setValue} question={{ id: 'q', type, text: 'Which one?', options: ['3', '5'], marks: 1 }} /><output>{value}</output></>;
  };
  it('sends the position of the chosen option, not its text', async () => {
    render(<Asked type="MULTIPLE_CHOICE" />);
    await userEvent.click(screen.getByRole('radio', { name: '5' }));
    expect(screen.getByRole('status')).toHaveTextContent('1');
  });
  it('labels a number field with its question', async () => {
    render(<Asked type="NUMERIC" />);
    await userEvent.type(screen.getByRole('textbox', { name: /Which one/ }), '2.5');
    expect(screen.getByRole('status')).toHaveTextContent('2.5');
  });
});

describe('AttemptResult', () => {
  const question = { id: 'q', position: 1, type: 'NUMERIC' as const, text: '2 + 2', options: [], topic: 'Adding', marks: 1 };
  const attempt = {
    id: 'a', studentId: 's', attemptNumber: 1, status: 'GRADED' as const, marksAwarded: 0, marksTotal: 1, score: 0, submittedAt: '2026-05-01T08:00:00Z', teacherNote: null, answersHidden: true,
    assignment: { id: 'w', title: 'Quiz', type: 'QUIZ', topic: 'Adding', maxAttempts: 2, dueDate: null, courseId: 'c', course: { title: 'Mathematics' } },
    student: { regNo: '1', user: { fullName: 'Asha' } }, answers: [{ id: 'x', response: '5', correct: false, marksAwarded: 0, question }],
  };
  it('says why the right answers are missing and offers another try', () => {
    render(<MemoryRouter><AttemptResult attempt={attempt} /></MemoryRouter>);
    expect(screen.getByText(/right answers stay hidden/)).toBeInTheDocument();
    expect(screen.queryByText(/^Right answer/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/app/assignments/w');
  });
});
