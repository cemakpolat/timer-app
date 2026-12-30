import React from 'react';
import { render, screen } from '@testing-library/react';
import Identicon, { getIdenticonCells } from '../components/ui/Identicon';

describe('Identicon', () => {
  it('draws the same symmetric pattern for the same user and different ones for others', () => {
    const cells = getIdenticonCells('M5dxmeZRoEPMvK6MPPUFOKU8ZUH3');
    expect(getIdenticonCells('M5dxmeZRoEPMvK6MPPUFOKU8ZUH3')).toEqual(cells);
    expect(getIdenticonCells('VGdvds3PV8VD9QhE5rXUQ5LFXgH2')).not.toEqual(cells);
    cells.forEach(([x, y]) => {
      expect(cells).toContainEqual([4 - x, y]);
    });
  });

  it('renders inline without loading an external image', () => {
    render(<Identicon seed="user-1" className="ff-room-avatar" />);
    expect(screen.getByTestId('identicon')).toHaveClass('ff-room-avatar');
    expect(screen.queryByRole('img', { hidden: true })).not.toBeInTheDocument();
  });
});
