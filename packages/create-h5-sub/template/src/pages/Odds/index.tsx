/**
 * 赔率页：独立异步 chunk。路径由 pages/Odds 扫成 /odds。
 */
import { CsrLink } from "@micro-ky/components/csr";
import { useTranslation } from "react-i18next";
import styles from "@/pages/Odds/Odds.module.scss";

/** 赔率页。单独的异步包。 */
export default function Odds() {
  const { t } = useTranslation("__REMOTE_KEY__");
  return (
    <article className={styles.page}>
      <CsrLink to="/" className={styles.back}>
        {t("nav.back")}
      </CsrLink>
      <h3>{t("nav.odds")}</h3>
      <ul className={styles.list}>
        <li>{t("odds.1")}</li>
        <li>{t("odds.2")}</li>
        <li>{t("odds.3")}</li>
      </ul>
    </article>
  );
}
