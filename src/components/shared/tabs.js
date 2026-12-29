// ARIA tabs helpers: render the tab buttons with `tabProps` inside an element with
// role="tablist" and `onKeyDown={handleTabListKeyDown}`, and the content with `tabPanelProps`.

export const tabProps = (idPrefix, tab, activeTab) => ({
  type: 'button',
  role: 'tab',
  id: `${idPrefix}-tab-${tab}`,
  'aria-selected': activeTab === tab,
  'aria-controls': `${idPrefix}-panel-${tab}`,
  tabIndex: activeTab === tab ? 0 : -1,
});

export const tabPanelProps = (idPrefix, tab) => ({
  role: 'tabpanel',
  id: `${idPrefix}-panel-${tab}`,
  'aria-labelledby': `${idPrefix}-tab-${tab}`,
});

// Arrow keys, Home and End move between tabs and activate the focused one
export function handleTabListKeyDown(event) {
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]:not([disabled])'));
  const current = tabs.indexOf(document.activeElement);
  if (current === -1 || tabs.length === 0) return;
  event.preventDefault();
  let next = current;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = tabs.length - 1;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
  else next = (current + 1) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
}
