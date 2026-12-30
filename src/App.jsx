import Building from './building/Building.jsx';

// The whole site is one building: an elevator cab, a floor behind its doors
// for every stop in floors.js, and a résumé desk that can be laid over any of
// them.
export default function App() {
  return <Building />;
}
