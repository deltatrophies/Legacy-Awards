import Footer from "../components/layout/Footer.jsx";
import Navbar from "../components/layout/Navbar.jsx";
import AwardAssistant from "../components/common/AwardAssistant.jsx";

export default function SiteLayout({ children }) {
  return (
    <>
      <Navbar />
      <div className="site-nav-spacer" aria-hidden="true" />
      {children}
      <AwardAssistant />
      <Footer />
    </>
  );
}
