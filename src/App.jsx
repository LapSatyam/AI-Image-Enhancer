import Home from "./Pages/Home.jsx";
import { Analytics } from "@vercel/analytics/next";

const App = () => {
  return (
    <>
      <Home />;
      <Analytics />
    </>
  );
};

export default App;
