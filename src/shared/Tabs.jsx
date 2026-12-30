import { useRef } from 'react';

// A row of tabs driven by the address: a floor passes `rest[0]` as `current`
// and `open` as `onSelect`, so every tab has its own link and Back works.
//
//   <Tabs label="Traxii" tabs={[{ id: 'card', label: 'Card' }]} current={tab} onSelect={open} />
//
// The first tab is the floor's bare address, so it is opened with no argument.
// Style it per floor through .tabs / .tab / .tab[aria-selected='true'].
export function Tabs({ tabs, current, onSelect, label, className = '' }) {
  const list = useRef(null);
  const select = (index) => {
    const tab = tabs[index];
    onSelect(index === 0 ? undefined : tab.id);
  };
  const onKeyDown = (event) => {
    const index = tabs.findIndex((tab) => tab.id === current);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    select(next);
    const buttons = list.current ? list.current.querySelectorAll('[role="tab"]') : [];
    if (buttons[next]) buttons[next].focus();
  };
  return (
    <div className={`tabs ${className}`} role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown}>
      {tabs.map((tab, index) => {
        const selected = tab.id === current;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            // Only the open tab's panel is on the page, so only it can be named.
            aria-controls={selected ? `panel-${tab.id}` : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={(event) => {
              // Safari and Firefox on a Mac do not give a button the keyboard
              // when it is clicked, and the arrow keys above work from the tab
              // that has it.
              event.currentTarget.focus({ preventScroll: true });
              select(index);
            }}
          >
            {tab.label}
            {tab.count !== undefined && <span className="tab-count">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id, children, className = '' }) {
  return (
    <div className={`tab-panel ${className}`} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`}>
      {children}
    </div>
  );
}
