/**
 * Y 系 H5 各站接口域名与站点号。
 * 由原 env-cmdrc 的 YH5_PLATFORM_MAP 迁入，后续在本包维护并自行发布。
 * fat / uat / prod 对应这里的 dev / release / prod。
 */

export type PlatformEnv = "dev" | "release" | "prod";

export interface PlatformEnvConfig {
  NEXT_PUBLIC_API_BASE_URL: string;
  NEXT_PUBLIC_SITE_ID: number | string;
  NEXT_PUBLIC_API_SPORT_BASE_URLS?: Record<string, string>;
  SERVER_VIDEO_URL?: string;
  NEXT_PUBLIC_API_SWITHLINE_KEY?: string;
  NEXT_PUBLIC_API_WEBCLIP_URL?: string;
  NEXT_PUBLIC_TEXT_REPLACEMENT_PAIRS?: string;
}

export interface PlatformSiteConfig {
  dev: PlatformEnvConfig;
  release: PlatformEnvConfig;
  prod: PlatformEnvConfig;
}

export const YH5_PLATFORM_MAP: Record<string, PlatformSiteConfig> = {
  "ayx": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y1-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 1001,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "DY6Oao2YYu7u6l7A",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y1-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 1000,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://ry1ix.ta74rgbj.com",
      "NEXT_PUBLIC_SITE_ID": 1001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://106.53.207.136:9529"
    }
  },
  "leyu": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y2-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 2000,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "vlH716MVpgdD6ZpH",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y2-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 2000,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://ma2g6.rm8s6i00.com",
      "NEXT_PUBLIC_SITE_ID": 2001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://81.71.158.213:9529"
    }
  },
  "hth": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y3-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 3000,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "ZMit6uyS24d9TH5V",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y3-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 3000,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://v3uu8.fwerx96d.com",
      "NEXT_PUBLIC_SITE_ID": 3001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://43.136.116.198:9529"
    }
  },
  "ky": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y4-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 4002,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "14c5XOA67TgbCPmV",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y4-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 4003,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.tu85ra.com",
      "NEXT_PUBLIC_SITE_ID": 4002,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://159.75.127.191:9529"
    }
  },
  "yx": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y5-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 4005,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "zHkHpjL5DVWZJ0Qh",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y5-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 4004,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.fb29g.com",
      "NEXT_PUBLIC_SITE_ID": 4005,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://1.14.131.210:9529"
    }
  },
  "jn": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y6-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 1001,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "5ySyrm27DiCxb6v8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y6-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 6000,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "ZMit6uyS24d9TH5V",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://121.37.136.8:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.6tqqsd.com",
      "NEXT_PUBLIC_SITE_ID": 6001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://118.89.62.12:9529"
    }
  },
  "ml": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y9-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 1001,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "5ySyrm27DiCxb6v8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y9-uat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 9000,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "ZMit6uyS24d9TH5V",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://43.139.244.241:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.abcccs6j.com",
      "NEXT_PUBLIC_SITE_ID": 9001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://106.53.181.200:9529"
    }
  },
  "ml2": {
    "dev": {
      "NEXT_PUBLIC_API_BASE_URL": "https://y10-fat-h5.abc9by6pt.com",
      "NEXT_PUBLIC_SITE_ID": 1001,
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "5ySyrm27DiCxb6v8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "https://json.fgry45iy.com"
    },
    "release": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.k9uatproxy.com",
      "NEXT_PUBLIC_SITE_ID": 11000,
      "NEXT_PUBLIC_API_SPORT_BASE_URLS": {
        "IMTY": "https://ybbw031-mxxmm-test.imapi.net",
        "YBTY": "https://api2.sportxxx278gwf4.com",
        "FBTY": "https://sportapi.fastball2.com"
      },
      "SERVER_VIDEO_URL": "http://16.162.206.193:80",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "ZMit6uyS24d9TH5V",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://43.139.244.241:9529"
    },
    "prod": {
      "NEXT_PUBLIC_API_BASE_URL": "http://api.fjd31f.com",
      "NEXT_PUBLIC_SITE_ID": 11001,
      "SERVER_VIDEO_URL": "http://po.video.com",
      "NEXT_PUBLIC_API_SWITHLINE_KEY": "g1kD3G46J2j9c3S8",
      "NEXT_PUBLIC_API_WEBCLIP_URL": "http://106.53.181.200:9529"
    }
  }
};

/** 场馆数量等微服务缓存域名。 */
export const MICRO_MAP: Record<PlatformEnv, { NEXT_PUBLIC_API_MICROSERVICE_URL: string }> = {
  "dev": {
    "NEXT_PUBLIC_API_MICROSERVICE_URL": "https://fat-ms.abc9by6pt.com"
  },
  "release": {
    "NEXT_PUBLIC_API_MICROSERVICE_URL": "https://uat-ms.abc9by6pt.com"
  },
  "prod": {
    "NEXT_PUBLIC_API_MICROSERVICE_URL": "https://production-microservices.yk8s.in"
  }
};
