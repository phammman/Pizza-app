import LogoImg from "../assets/logo.png";
import { NavLink } from "react-router-dom";
import {
  FaChevronRight,
  FaFacebookF,
  FaHeadset,
  FaInstagram,
  FaPhone,
  FaTiktok,
  FaTruckFast,
  FaYoutube,
} from "react-icons/fa6";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <section className="footer-brand">
          <div className="footer-brand-lockup">
            <img src={LogoImg} alt="" className="footer-logo" />
            <div className="footer-brand-copy">
              <strong>Manax</strong>
              <span>PIZZA &amp; MORE</span>
            </div>
          </div>
          <p className="footer-description">
            Mang hương vị pizza Ý đích thực đến với mọi nhà. Tươi ngon mỗi ngày!
          </p>

          <div className="footer-services">
            <div className="footer-service">
              <span className="footer-service-icon"><FaTruckFast /></span>
              <span>Giao hàng<br />nhanh chóng</span>
            </div>
            <div className="footer-service">
              <span className="footer-service-icon"><FaHeadset /></span>
              <span>Hỗ trợ<br />24/7</span>
            </div>
          </div>

          <div className="footer-phone-row">
            <a className="footer-phone" href="tel:19006066">
              <FaPhone aria-hidden="true" />
              <strong>0923656195</strong>
            </a>
            <span className="footer-hours">(9:30 - 21:30)</span>
          </div>
        </section>

        <nav className="footer-column" aria-label="Giới thiệu">
          <h3>Giới thiệu</h3>
          <NavLink to="/"><FaChevronRight />Hệ thống nhà hàng</NavLink>
          <NavLink to="/"><FaChevronRight />Câu chuyện thương hiệu</NavLink>
          <NavLink to="/"><FaChevronRight />Tin tức và sự kiện</NavLink>
          <NavLink to="/"><FaChevronRight />Tuyển dụng</NavLink>
          <NavLink to="/"><FaChevronRight />Liên hệ</NavLink>
        </nav>

        <nav className="footer-column" aria-label="Hỗ trợ khách hàng">
          <h3>Hỗ trợ khách hàng</h3>
          <NavLink to="/"><FaChevronRight />Hướng dẫn mua hàng</NavLink>
          <NavLink to="/"><FaChevronRight />Chính sách giao hàng</NavLink>
          <NavLink to="/"><FaChevronRight />Chính sách bảo mật</NavLink>
          <NavLink to="/"><FaChevronRight />Điều khoản sử dụng</NavLink>
          <NavLink to="/"><FaChevronRight />FAQ</NavLink>
        </nav>

        <nav className="footer-column" aria-label="Chính sách">
          <h3>Chính sách</h3>
          <NavLink to="/"><FaChevronRight />Chính sách đổi trả</NavLink>
          <NavLink to="/"><FaChevronRight />Chính sách bảo hành</NavLink>
          <NavLink to="/"><FaChevronRight />Chính sách thanh toán</NavLink>
          <NavLink to="/"><FaChevronRight />Chính sách khách hàng thân thiết</NavLink>
        </nav>

        <section className="footer-social-column">
          <h3>Kết nối với chúng tôi</h3>
          <div className="footer-socials" aria-label="Mạng xã hội">
            <span title="Facebook"><FaFacebookF /></span>
            <span title="Instagram"><FaInstagram /></span>
            <span title="TikTok"><FaTiktok /></span>
            <span title="YouTube"><FaYoutube /></span>
          </div>
        </section>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Pizzeria Pizza &amp; More. All rights reserved.</span>
        <div className="footer-categories" aria-label="Danh mục sản phẩm">
          <span>Pizza</span><i />
          <span>Pasta</span><i />
          <span>Salad</span><i />
          <span>Drinks</span>
        </div>
      </div>
    </footer>
  );
}