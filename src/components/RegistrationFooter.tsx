import { privateSiteConfig } from "@/lib/private-config";

export default function RegistrationFooter() {
  const reg = privateSiteConfig?.registration;
  if (!reg || (!reg.icp && !reg.police)) return null;

  return (
    <footer className="registration-footer" data-koi-avoid="true">
      {reg.icp && (
        <a
          href={reg.icpUrl ?? "https://beian.miit.gov.cn/"}
          target="_blank"
          rel="noopener noreferrer"
        >
          {reg.icp}
        </a>
      )}
      {reg.police && (
        <a
          href={reg.policeUrl ?? "https://beian.mps.gov.cn/"}
          target="_blank"
          rel="noopener noreferrer"
        >
          {reg.policeIcon && (
            <img src={reg.policeIcon} alt="" width={14} height={16} />
          )}
          {reg.police}
        </a>
      )}
    </footer>
  );
}
