// Picks the tab named by the address, or the first one.
//
//   const { rest, open } = useBuilding();
//   const tab = currentTab(TABS, rest);
export function currentTab(tabs, rest) {
  const wanted = rest && rest[0];
  return tabs.some((tab) => tab.id === wanted) ? wanted : tabs[0].id;
}
