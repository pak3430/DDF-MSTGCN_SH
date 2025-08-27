/**
 * 백엔드 API 스키마와 완전히 일치하는 TypeScript 타입 정의
 * 백엔드 Pydantic 스키마와 1:1 매핑
 */

// ===== COMMON TYPES =====

export interface Coordinate {
  lat: number;
  lng: number;
}

export interface Boundary {
  coordinates: Coordinate[][];
}

// ===== TRAFFIC API TYPES =====

export interface HourlyPattern {
  hour: number; // 0-23
  avg_ride_passengers: number;
  avg_alight_passengers: number; 
  avg_total_passengers: number;
}

export interface PeakHourInfo {
  hour: number; // 0-23
  avg_total_passengers: number;
}

export interface PeakHours {
  weekday_morning_peak: PeakHourInfo;
  weekday_evening_peak: PeakHourInfo;
  weekend_peak: PeakHourInfo;
}

export interface HourlyTrafficResponse {
  // 기본 정보
  analysis_month: string; // "YYYY-MM"
  region_type: "seoul" | "district";
  region_name: string;
  district_name?: string;
  
  // 시간대별 패턴
  weekday_patterns: HourlyPattern[]; // 24개 항목
  weekend_patterns: HourlyPattern[]; // 24개 항목
  
  // 피크 시간 정보
  peak_hours: PeakHours;
  
  // 집계 정보
  total_weekday_passengers: number;
  total_weekend_passengers: number;
  weekday_weekend_ratio: number;
}

export interface HourlyTrafficRequest {
  analysis_month: string; // "YYYY-MM"
  region_type: "seoul" | "district";
  district_name?: string;
}

// ===== HEATMAP API TYPES =====

export interface StationTraffic {
  station_id: string;
  station_name: string;
  coordinate: Coordinate;
  total_traffic: number;
  total_ride: number;
  total_alight: number;
  daily_average: number;
}

export interface DistrictTraffic {
  district_code: string;
  district_name: string;
  boundary: Boundary;
  
  // 교통량 집계
  total_traffic: number;
  total_ride: number;
  total_alight: number;
  daily_average: number;
  station_count: number;
  
  // 정류장별 상세 데이터
  stations: StationTraffic[];
  
  // 순위 정보
  traffic_rank: number;
  traffic_density: number;
}

export interface HeatmapStatistics {
  max_district_traffic: number;
  min_district_traffic: number;
  max_station_traffic: number;
  min_station_traffic: number;
  total_seoul_traffic: number;
  total_stations: number;
  district_traffic_quartiles: [number, number, number]; // Q1, Q2, Q3
  station_traffic_quartiles: [number, number, number]; // Q1, Q2, Q3
}

export interface SeoulHeatmapResponse {
  // 기본 정보
  analysis_month: string; // "YYYY-MM"
  seoul_boundary: Boundary;
  
  // 구별 계층적 데이터
  districts: DistrictTraffic[];
  
  // 통계
  statistics: HeatmapStatistics;
  
  // 메타데이터
  data_period: string;
  last_updated: string;
}

export interface HeatmapRequest {
  analysis_month: string; // "YYYY-MM"
  include_station_details: boolean;
  min_traffic_threshold?: number;
}

// ===== CHART COMPONENT TYPES =====

/**
 * 차트 라이브러리(recharts)에서 사용하는 형태로 변환된 데이터
 */
export interface ChartHourlyData {
  hour: string; // "00", "01", ..., "23"
  boarding: number;
  alighting: number;
  total: number;
}

export interface ChartTrafficData {
  weekday: ChartHourlyData[];
  weekend: ChartHourlyData[];
}

/**
 * 프론트엔드 컴포넌트에서 사용하는 처리된 데이터
 */
export interface ProcessedTrafficData {
  peakHourPassengers: number;
  boardingAlighting: {
    totalBoarding: number;
    totalAlighting: number;
    netFlow: number;
  };
  hourlyPattern: ChartTrafficData;
  peakHours: PeakHours;
  regionInfo: {
    analysis_month: string;
    region_type: "seoul" | "district";
    region_name: string;
    district_name?: string;
  };
}

/**
 * 히트맵 컴포넌트에서 사용하는 처리된 데이터
 */
export interface ProcessedHeatmapData {
  districts: {
    name: string;
    code: string;
    totalTraffic: number;
    rank: number;
    coordinate: Coordinate; // 구 중심 좌표
    boundary: Boundary;
    stationCount: number;
    density: number;
  }[];
  stations: {
    id: string;
    name: string;
    coordinate: Coordinate;
    totalTraffic: number;
    districtName: string;
    dailyAverage: number;
  }[];
  statistics: HeatmapStatistics;
  metadata: {
    analysis_month: string;
    data_period: string;
    last_updated: string;
  };
}

// ===== API ERROR TYPES =====

export interface ApiError {
  detail: string;
  status_code?: number;
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
  message?: string;
}

// ===== UTILITY TYPES =====

export type RegionType = "seoul" | "district";

export interface DistrictOption {
  value: string;
  label: string;
}

export const SEOUL_DISTRICTS: DistrictOption[] = [
  { value: "강남구", label: "강남구" },
  { value: "강동구", label: "강동구" },
  { value: "강북구", label: "강북구" },
  { value: "강서구", label: "강서구" },
  { value: "관악구", label: "관악구" },
  { value: "광진구", label: "광진구" },
  { value: "구로구", label: "구로구" },
  { value: "금천구", label: "금천구" },
  { value: "노원구", label: "노원구" },
  { value: "도봉구", label: "도봉구" },
  { value: "동대문구", label: "동대문구" },
  { value: "동작구", label: "동작구" },
  { value: "마포구", label: "마포구" },
  { value: "서대문구", label: "서대문구" },
  { value: "서초구", label: "서초구" },
  { value: "성동구", label: "성동구" },
  { value: "성북구", label: "성북구" },
  { value: "송파구", label: "송파구" },
  { value: "양천구", label: "양천구" },
  { value: "영등포구", label: "영등포구" },
  { value: "용산구", label: "용산구" },
  { value: "은평구", label: "은평구" },
  { value: "종로구", label: "종로구" },
  { value: "중구", label: "중구" },
  { value: "중랑구", label: "중랑구" }
];