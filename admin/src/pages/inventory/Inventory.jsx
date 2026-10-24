import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { FaPlus, FaWarehouse, FaExchangeAlt, FaExclamationTriangle, FaFileInvoice } from "react-icons/fa";

import api from "../../services/api";
import socket from "../../services/socket";
import { getRole, canManageInventory, canOperateInventory } from "../../untils/auth";
import { errMsg } from "./inventoryUtils";

import OverviewTab from "./OverviewTab";
import IngredientsTab from "./IngredientsTab";
import HistoryTab from "./HistoryTab";
import ReceiptsTab from "./ReceiptsTab";
import SuppliersTab from "./SuppliersTab";
import RecipesTab from "./RecipesTab";
import ConsumptionsTab from "./ConsumptionsTab";
import IngredientFormModal from "./IngredientFormModal";
import IngredientDetailModal from "./IngredientDetailModal";
import StockModal from "./StockModal";

import "../../style/inventory.css";

const TABS = [
  ["overview", "Tổng quan"],
  ["ingredients", "Nguyên liệu"],
  ["history", "Lịch sử kho"],
  ["receipts", "Phiếu nhập"],
  ["suppliers", "Nhà cung cấp"],
  ["recipes", "Định mức"],
  ["consumptions", "Tiêu hao theo đơn"],
];
const TAB_KEYS = TABS.map(([k]) => k);

export default function Inventory() {
  const role = getRole();
  const canManage = canManageInventory(role);
  const canOperate = canOperateInventory(role);

  const navigate = useNavigate();

  // Tab lưu trên URL (?tab=receipts) để quay lại từ trang lập phiếu đúng tab
  const [params, setParams] = useSearchParams();
  const tab = TAB_KEYS.includes(params.get("tab")) ? params.get("tab") : "overview";
  const setTab = useCallback((t) => setParams({ tab: t }), [setParams]);
  const [listStatus, setListStatus] = useState("");
  const [consStatus, setConsStatus] = useState("");
  const [consSummary, setConsSummary] = useState(null);
  const [stats, setStats] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // modal state
  const [detailId, setDetailId] = useState(null);
  const [formModal, setFormModal] = useState(null); // { ingredient|null }
  const [stockModal, setStockModal] = useState(null); // { ingredient|null, type }

  useEffect(() => {
    let cancelled = false;

    api
      .get("/inventory/stats")
      .then((res) => !cancelled && setStats(res.data.data))
      .catch((e) => !cancelled && toast.error(errMsg(e, "Không tải được số liệu kho")));

    // số đơn hàng chưa trừ được nguyên liệu (để cảnh báo)
    api
      .get("/consumptions/summary")
      .then((res) => !cancelled && setConsSummary(res.data.data))
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // sau mọi thay đổi dữ liệu: nạp lại stats + danh sách + lịch sử
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);
  const closeDetail = useCallback(() => setDetailId(null), []);

  useEffect(() => {
    socket.on("inventory:changed", refresh);
    window.addEventListener("realtime:resync", refresh);

    return () => {
      socket.off("inventory:changed", refresh);
      window.removeEventListener("realtime:resync", refresh);
    };
  }, [refresh]);

  const goList = (status = "") => {
    setListStatus(status);
    setTab("ingredients");
  };

  const goConsumptions = (status = "") => {
    setConsStatus(status);
    setTab("consumptions");
  };

  const openStock = (ingredient, type = "import") => {
    setDetailId(null);
    setStockModal({ ingredient, type });
  };

  const alertCount = (stats?.lowStock || 0) + (stats?.outOfStock || 0);

  return (
    <div className="inv-container">
      <div className="inv-header">
        <div className="inv-title">
          <h2><FaWarehouse /> Kho nguyên liệu</h2>
          <span>Quản lý tồn kho, nhập/xuất và cảnh báo nguyên liệu</span>
        </div>
        <div className="inv-header-actions">
          {canOperate && (
            <button className="inv-btn ghost" onClick={() => openStock(null, "import")}>
              <FaExchangeAlt /> Nhập / xuất nhanh
            </button>
          )}
          {canManage && (
            <button className="inv-btn ghost" onClick={() => setFormModal({ ingredient: null })}>
              <FaPlus /> Thêm nguyên liệu
            </button>
          )}
          {canOperate && (
            <button className="inv-btn primary" onClick={() => navigate("/inventory/receipts/new")}>
              <FaFileInvoice /> Tạo phiếu nhập
            </button>
          )}
        </div>
      </div>

      {alertCount > 0 && (
        <div className="inv-banner" role="alert">
          <FaExclamationTriangle />
          <span>
            {stats.outOfStock > 0 && <b>{stats.outOfStock} nguyên liệu hết hàng</b>}
            {stats.outOfStock > 0 && stats.lowStock > 0 && ", "}
            {stats.lowStock > 0 && <b>{stats.lowStock} nguyên liệu sắp hết</b>}
            {" "}— cần nhập thêm.
          </span>
          <button onClick={() => goList(stats.outOfStock > 0 ? "out_of_stock" : "low_stock")}>
            Xem danh sách
          </button>
        </div>
      )}

      {consSummary?.insufficient > 0 && (
        <div className="inv-banner" role="alert">
          <FaExclamationTriangle />
          <span>
            <b>{consSummary.insufficient} đơn hàng chưa trừ được nguyên liệu</b> do không đủ tồn kho
            {" "}— nhập thêm hàng rồi trừ lại.
          </span>
          <button onClick={() => goConsumptions("insufficient")}>Xem đơn</button>
        </div>
      )}

      <div className="inv-tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={tab === key ? "active" : ""} onClick={() =>
              key === "ingredients" ? goList("") : key === "consumptions" ? goConsumptions("") : setTab(key)
            }>
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <OverviewTab
          stats={stats}
          canOperate={canOperate}
          onStock={openStock}
          onGoList={goList}
          onGoHistory={() => setTab("history")}
        />
      )}

      {tab === "ingredients" && (
        <IngredientsTab
          key={listStatus}
          refreshKey={refreshKey}
          initialStatus={listStatus}
          canManage={canManage}
          canOperate={canOperate}
          onView={setDetailId}
          onEdit={(ing) => setFormModal({ ingredient: ing })}
          onStock={openStock}
          onChanged={refresh}
        />
      )}

      {tab === "history" && <HistoryTab refreshKey={refreshKey} />}

      {tab === "receipts" && (
        <ReceiptsTab refreshKey={refreshKey} canOperate={canOperate} onChanged={refresh} />
      )}

      {tab === "recipes" && (
        <RecipesTab refreshKey={refreshKey} canManage={canManage} onChanged={refresh} />
      )}

      {tab === "consumptions" && (
        <ConsumptionsTab
          key={consStatus}
          refreshKey={refreshKey}
          initialStatus={consStatus}
          canOperate={canOperate}
          onChanged={refresh}
        />
      )}

      {tab === "suppliers" && (
        <SuppliersTab
          refreshKey={refreshKey}
          canManage={canManage}
          canOperate={canOperate}
          onChanged={refresh}
        />
      )}

      {detailId && (
        <IngredientDetailModal
          key={`${detailId}-${refreshKey}`}
          id={detailId}
          canManage={canManage}
          canOperate={canOperate}
          onClose={closeDetail}
          onStock={openStock}
          onEdit={(ing) => {
            setDetailId(null);
            setFormModal({ ingredient: ing });
          }}
        />
      )}

      {formModal && (
        <IngredientFormModal
          ingredient={formModal.ingredient}
          onClose={() => setFormModal(null)}
          onSaved={() => {
            setFormModal(null);
            refresh();
          }}
        />
      )}

      {stockModal && (
        <StockModal
          ingredient={stockModal.ingredient}
          initialType={stockModal.type}
          canAdjust={canManage}
          onClose={() => setStockModal(null)}
          onDone={() => {
            setStockModal(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}
