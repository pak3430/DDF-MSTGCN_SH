import {
  HourlyTrafficResponse,
  HourlyTrafficRequest,
  SeoulHeatmapResponse,
  HeatmapRequest,
  ProcessedTrafficData,
  ProcessedHeatmapData,
  ChartHourlyData,
  Coordinate,
  ApiError
} from './api-types';

/**
 * 실제 백엔드 API와 연결하는 API 클라이언트
 * FastAPI + Swagger 기반의 RESTful API 호출
 */
class TrafficApiClient {
  private baseURL: string;

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
  }

  // ===== PRIVATE HELPER METHODS =====

  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      let error: ApiError;
      try {
        error = await response.json();
      } catch {
        error = {
          detail: `HTTP ${response.status}: ${response.statusText}`,
          status_code: response.status
        };
      }
      throw error;
    }
    return response.json();
  }

  private buildQueryParams(params: Record<string, any>): string {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    return searchParams.toString();
  }

  // ===== TRAFFIC API METHODS =====

  /**
   * 시간대별 교통량 데이터 조회
   * @param request 요청 파라미터
   * @returns 처리된 트래픽 데이터
   */
  async getHourlyTraffic(request: HourlyTrafficRequest): Promise<ProcessedTrafficData> {
    try {
      const queryParams = this.buildQueryParams({
        analysis_month: request.analysis_month,
        region_type: request.region_type,
        district_name: request.district_name
      });

      const url = `${this.baseURL}/api/v1/traffic/hourly?${queryParams}`;
      console.log(`[API] Fetching hourly traffic: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const backendData: HourlyTrafficResponse = await this.handleResponse(response);
      
      // 백엔드 데이터를 프론트엔드 형태로 변환
      return this.transformTrafficData(backendData);

    } catch (error) {
      console.error('시간대별 교통량 조회 실패:', error);
      
      // 에러 시 기본값 반환
      return this.getDefaultTrafficData(request);
    }
  }

  /**
   * 백엔드 API 응답을 프론트엔드에서 사용할 형태로 변환
   */
  private transformTrafficData(backendData: HourlyTrafficResponse): ProcessedTrafficData {
    // 시간대별 패턴을 차트 데이터로 변환
    const weekdayChartData: ChartHourlyData[] = backendData.weekday_patterns.map(pattern => ({
      hour: pattern.hour.toString().padStart(2, '0'),
      boarding: Math.round(pattern.avg_ride_passengers),
      alighting: Math.round(pattern.avg_alight_passengers),
      total: Math.round(pattern.avg_total_passengers)
    }));

    const weekendChartData: ChartHourlyData[] = backendData.weekend_patterns.map(pattern => ({
      hour: pattern.hour.toString().padStart(2, '0'),
      boarding: Math.round(pattern.avg_ride_passengers),
      alighting: Math.round(pattern.avg_alight_passengers),
      total: Math.round(pattern.avg_total_passengers)
    }));

    // 피크 시간 승객 수 계산
    const peakHourPassengers = Math.max(
      backendData.peak_hours.weekday_morning_peak.avg_total_passengers,
      backendData.peak_hours.weekday_evening_peak.avg_total_passengers,
      backendData.peak_hours.weekend_peak.avg_total_passengers
    );

    return {
      peakHourPassengers: Math.round(peakHourPassengers),
      boardingAlighting: {
        totalBoarding: Math.round(backendData.total_weekday_passengers * 0.52), // 대략적인 승차 비율
        totalAlighting: Math.round(backendData.total_weekday_passengers * 0.48), // 대략적인 하차 비율
        netFlow: Math.round(backendData.total_weekday_passengers * 0.04) // 순 유입
      },
      hourlyPattern: {
        weekday: weekdayChartData,
        weekend: weekendChartData
      },
      peakHours: backendData.peak_hours,
      regionInfo: {
        analysis_month: backendData.analysis_month,
        region_type: backendData.region_type,
        region_name: backendData.region_name,
        district_name: backendData.district_name
      }
    };
  }

  // ===== HEATMAP API METHODS =====

  /**
   * 서울시 히트맵 데이터 조회
   * @param request 요청 파라미터
   * @returns 처리된 히트맵 데이터
   */
  async getSeoulHeatmap(request: HeatmapRequest): Promise<ProcessedHeatmapData> {
    try {
      const queryParams = this.buildQueryParams({
        analysis_month: request.analysis_month,
        include_station_details: request.include_station_details,
        min_traffic_threshold: request.min_traffic_threshold
      });

      const url = `${this.baseURL}/api/v1/heatmap/seoul?${queryParams}`;
      console.log(`[API] Fetching Seoul heatmap: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const backendData: SeoulHeatmapResponse = await this.handleResponse(response);
      
      // 백엔드 데이터를 프론트엔드 형태로 변환
      return this.transformHeatmapData(backendData);

    } catch (error) {
      console.error('서울시 히트맵 조회 실패:', error);
      
      // 에러 시 기본값 반환
      return this.getDefaultHeatmapData();
    }
  }

  /**
   * 특정 구 히트맵 데이터 조회
   * @param districtName 구명
   * @param analysisMonth 분석 월
   * @param minTrafficThreshold 최소 교통량 임계값
   * @returns 해당 구의 상세 데이터
   */
  async getDistrictHeatmap(
    districtName: string,
    analysisMonth: string,
    minTrafficThreshold?: number
  ): Promise<ProcessedHeatmapData> {
    try {
      const queryParams = this.buildQueryParams({
        analysis_month: analysisMonth,
        min_traffic_threshold: minTrafficThreshold
      });

      const url = `${this.baseURL}/api/v1/heatmap/districts/${encodeURIComponent(districtName)}?${queryParams}`;
      console.log(`[API] Fetching district heatmap: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const backendData = await this.handleResponse(response);
      
      // 단일 구 데이터를 전체 형태로 변환
      return this.transformSingleDistrictData(backendData, analysisMonth);

    } catch (error) {
      console.error(`구별 히트맵 조회 실패 (${districtName}):`, error);
      
      // 에러 시 기본값 반환
      return this.getDefaultHeatmapData();
    }
  }

  /**
   * 히트맵 통계만 조회 (빠른 로딩용)
   */
  async getHeatmapStatistics(analysisMonth: string) {
    try {
      const queryParams = this.buildQueryParams({
        analysis_month: analysisMonth
      });

      const url = `${this.baseURL}/api/v1/heatmap/statistics?${queryParams}`;
      console.log(`[API] Fetching heatmap statistics: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      return await this.handleResponse(response);

    } catch (error) {
      console.error('히트맵 통계 조회 실패:', error);
      throw error;
    }
  }

  /**
   * 백엔드 히트맵 응답을 프론트엔드 형태로 변환
   */
  private transformHeatmapData(backendData: SeoulHeatmapResponse): ProcessedHeatmapData {
    // 구별 데이터 변환
    const districts = backendData.districts.map(district => {
      // 구 중심 좌표 계산 (정류장들의 평균)
      const centerCoordinate = this.calculateDistrictCenter(district.stations);

      return {
        name: district.district_name,
        code: district.district_code,
        totalTraffic: district.total_traffic,
        rank: district.traffic_rank,
        coordinate: centerCoordinate,
        boundary: district.boundary,
        stationCount: district.station_count,
        density: district.traffic_density
      };
    });

    // 정류장별 데이터 변환 (모든 구의 정류장을 평면화)
    const stations = backendData.districts.flatMap(district =>
      district.stations.map(station => ({
        id: station.station_id,
        name: station.station_name,
        coordinate: station.coordinate,
        totalTraffic: station.total_traffic,
        districtName: district.district_name,
        dailyAverage: station.daily_average
      }))
    );

    return {
      districts,
      stations,
      statistics: backendData.statistics,
      metadata: {
        analysis_month: backendData.analysis_month,
        data_period: backendData.data_period,
        last_updated: backendData.last_updated
      }
    };
  }

  /**
   * 단일 구 데이터를 전체 형태로 변환
   */
  private transformSingleDistrictData(districtData: any, analysisMonth: string): ProcessedHeatmapData {
    // 단일 구 데이터를 배열로 감싸서 기존 변환 로직 재사용
    const mockResponse: SeoulHeatmapResponse = {
      analysis_month: analysisMonth,
      seoul_boundary: { coordinates: [] }, // 빈 경계
      districts: [districtData],
      statistics: {
        max_district_traffic: districtData.total_traffic,
        min_district_traffic: districtData.total_traffic,
        max_station_traffic: Math.max(...districtData.stations.map((s: any) => s.total_traffic)),
        min_station_traffic: Math.min(...districtData.stations.map((s: any) => s.total_traffic)),
        total_seoul_traffic: districtData.total_traffic,
        total_stations: districtData.stations.length,
        district_traffic_quartiles: [0, 0, 0],
        station_traffic_quartiles: [0, 0, 0]
      },
      data_period: `${analysisMonth} (추정)`,
      last_updated: new Date().toISOString()
    };

    return this.transformHeatmapData(mockResponse);
  }

  /**
   * 구의 중심 좌표 계산
   */
  private calculateDistrictCenter(stations: any[]): Coordinate {
    if (stations.length === 0) {
      return { lat: 37.5665, lng: 126.9780 }; // 서울시청 좌표
    }

    const centerLat = stations.reduce((sum, station) => sum + station.coordinate.lat, 0) / stations.length;
    const centerLng = stations.reduce((sum, station) => sum + station.coordinate.lng, 0) / stations.length;

    return { lat: centerLat, lng: centerLng };
  }

  // ===== DEFAULT DATA METHODS =====

  /**
   * 에러 시 반환할 기본 트래픽 데이터
   */
  private getDefaultTrafficData(request: HourlyTrafficRequest): ProcessedTrafficData {
    const emptyHourlyData = Array.from({ length: 24 }, (_, i) => ({
      hour: i.toString().padStart(2, '0'),
      boarding: 0,
      alighting: 0,
      total: 0
    }));

    return {
      peakHourPassengers: 0,
      boardingAlighting: {
        totalBoarding: 0,
        totalAlighting: 0,
        netFlow: 0
      },
      hourlyPattern: {
        weekday: emptyHourlyData,
        weekend: emptyHourlyData
      },
      peakHours: {
        weekday_morning_peak: { hour: 8, avg_total_passengers: 0 },
        weekday_evening_peak: { hour: 18, avg_total_passengers: 0 },
        weekend_peak: { hour: 14, avg_total_passengers: 0 }
      },
      regionInfo: {
        analysis_month: request.analysis_month,
        region_type: request.region_type,
        region_name: request.region_type === 'seoul' ? '서울시' : request.district_name || '알 수 없음',
        district_name: request.district_name
      }
    };
  }

  /**
   * 에러 시 반환할 기본 히트맵 데이터
   */
  private getDefaultHeatmapData(): ProcessedHeatmapData {
    return {
      districts: [],
      stations: [],
      statistics: {
        max_district_traffic: 0,
        min_district_traffic: 0,
        max_station_traffic: 0,
        min_station_traffic: 0,
        total_seoul_traffic: 0,
        total_stations: 0,
        district_traffic_quartiles: [0, 0, 0],
        station_traffic_quartiles: [0, 0, 0]
      },
      metadata: {
        analysis_month: '2025-07',
        data_period: '데이터 없음',
        last_updated: new Date().toISOString()
      }
    };
  }

  // ===== HEALTH CHECK METHODS =====

  /**
   * API 상태 확인
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseURL}/api/v1/traffic/hourly/health`);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * 사용 가능한 지역 목록 조회 (하드코딩된 서울시 25개 구)
   */
  getAvailableDistricts() {
    return [
      "강남구", "강동구", "강북구", "강서구", "관악구", "광진구", "구로구", "금천구",
      "노원구", "도봉구", "동대문구", "동작구", "마포구", "서대문구", "서초구",
      "성동구", "성북구", "송파구", "양천구", "영등포구", "용산구", "은평구", "종로구", "중구", "중랑구"
    ];
  }
}

// 싱글톤 인스턴스 export
export const trafficApiClient = new TrafficApiClient();