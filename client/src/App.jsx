import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import AuthPanel from './components/AuthPanel';
import RequireAuth from './components/RequireAuth';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/ProductPage';
import Boxes from './pages/Boxes';
import BoxPage from './pages/BoxPage';
import About from './pages/About';
import Account from './pages/Account';
import MyOrders from './pages/MyOrders';
import FidelityCard from './pages/FidelityCard';
import Business from './pages/Business';
import DashboardLayout from './pages/dashboard/DashboardLayout';
import Overview from './pages/dashboard/Overview';
import Section from './pages/dashboard/Section';
import Sales from './pages/dashboard/Sales';
import BoxesAdmin from './pages/dashboard/BoxesAdmin';
import TrackOrder from './pages/TrackOrder';
import Driver from './pages/Driver';

export default function App() {
  return (
    <>
      <Navbar />
      <AuthPanel />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          {['men', 'women'].map((s) => (
            <Route key={s} path={`/${s}`} element={<Shop section={s} />} />
          ))}
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/boxes" element={<Boxes />} />
          <Route path="/boxes/:id" element={<BoxPage />} />
          <Route path="/about" element={<About />} />
          {/* Livreur: the secret link in the URL is the access */}
          <Route path="/delivery/:token" element={<Driver />} />

          {/* Any logged-in account */}
          <Route element={<RequireAuth />}>
            <Route path="/account" element={<Account />} />
            <Route path="/my-orders" element={<MyOrders />} />
            <Route path="/my-orders/:id/track" element={<TrackOrder />} />
          </Route>
          <Route element={<RequireAuth roles={['customer']} />}>
            <Route path="/fidelity" element={<FidelityCard />} />
          </Route>
          <Route element={<RequireAuth roles={['business']} />}>
            <Route path="/business" element={<Business />} />
          </Route>
          <Route element={<RequireAuth roles={['admin']} />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Overview />} />
              <Route path="men" element={<Section section="men" />} />
              <Route path="women" element={<Section section="women" />} />
              <Route path="boxes" element={<BoxesAdmin />} />
              <Route path="orders" element={<Section section="orders" />} />
              <Route path="sales" element={<Sales />} />
            </Route>
          </Route>
        </Routes>
      </main>
    </>
  );
}
