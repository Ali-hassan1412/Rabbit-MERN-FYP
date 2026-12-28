import { useLocation } from "react-router-dom";
import TopBar from "../Layout/TopBar";
import Navbar from "./Navbar";

const Header = () => {
  const { pathname } = useLocation();

  return (
    <>
      {pathname === "/" && <TopBar />}
      <Navbar />
    </>
  );
};

export default Header;
