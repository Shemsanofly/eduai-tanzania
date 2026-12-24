import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { QuestionInput } from '@/components/Questions';
import { RichText } from '@/components/RichText';

describe('RichText', () => {
  it('shows steps as a list and bold text, and never runs markup from an answer', () => {
    const { container } = render(<RichText text={'Look:\n1. Move the **5**\n2. Divide\n<img src=x onerror=alert(1)>'} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelector('strong')).toHaveTextContent('5');
    expect(container.querySelector('img')).toBeNull();
    expect(container).toHaveTextContent('<img src=x');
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
