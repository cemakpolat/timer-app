import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Select } from '../components/ui';

function Harness({ onChange = () => {}, onOuterEscape = () => {} }) {
  const [value, setValue] = useState('b');
  React.useEffect(() => {
    const handler = (event) => { if (event.key === 'Escape') onOuterEscape(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onOuterEscape]);
  return (
    <>
      <label htmlFor="fruit">Fruit</label>
      <Select id="fruit" value={value} onChange={(event) => { setValue(event.target.value); onChange(event.target.value); }}>
        <option value="a">Apple</option>
        <optgroup label="Berries">
          <option value="b">Blueberry</option>
          <option value="c" disabled>Cranberry</option>
          <option value="d">Dewberry</option>
        </optgroup>
      </Select>
    </>
  );
}

test('selects an option by click and reports a select-like change event', () => {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);
  const trigger = screen.getByRole('combobox', { name: 'Fruit' });
  expect(trigger).toHaveTextContent('Blueberry');

  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Berries')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: 'Apple' }));

  expect(onChange).toHaveBeenCalledWith('a');
  expect(trigger).toHaveTextContent('Apple');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

test('keyboard navigation skips disabled options and Escape does not reach the dialog', () => {
  const onChange = vi.fn();
  const onOuterEscape = vi.fn();
  render(<Harness onChange={onChange} onOuterEscape={onOuterEscape} />);
  const trigger = screen.getByRole('combobox', { name: 'Fruit' });

  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  expect(trigger).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Blueberry' }).id);
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  expect(trigger).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Dewberry' }).id);
  fireEvent.keyDown(trigger, { key: 'Enter' });
  expect(onChange).toHaveBeenCalledWith('d');

  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.keyDown(trigger, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onOuterEscape).not.toHaveBeenCalled();
});
