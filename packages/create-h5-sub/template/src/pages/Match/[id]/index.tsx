/**
 * 赛事详情：独立异步 chunk，进页才下载。路径由 pages/Match/[id] 扫成 /match/:id。
 */
import { CsrLink } from "@micro-ky/components/csr";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import styles from "@/pages/Match/Match.module.scss";

const COPY: Record<string, { titleKey: "item1" | "item2"; bodyKey: "match.football" | "match.basketball" }> = {
  football: { titleKey: "item1", bodyKey: "match.football" },
  basketball: { titleKey: "item2", bodyKey: "match.basketball" },
};

/** 赛事页。单独的异步包。 */
export default function Match() {
  const { t } = useTranslation("__REMOTE_KEY__");
  const { id = "football" } = useParams();
  const copy = COPY[id] || COPY.football;

  return (
    <article className={styles.page}>
      <CsrLink to="/" className={styles.back}>
        {t("nav.back")}
      </CsrLink>
      <h3>{t(copy.titleKey)}</h3>
      <p>{t(copy.bodyKey)}</p>
      <p className={styles.meta}>{t("match.kickoff")}</p>
    </article>
  );
}
