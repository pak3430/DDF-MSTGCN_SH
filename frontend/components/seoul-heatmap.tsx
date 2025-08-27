"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Map, 
  Layers, 
  Eye, 
  EyeOff, 
  BarChart3, 
  MapPin,
  Activity,
  TrendingUp
} from "lucide-react";

import { trafficApiClient } from '@/lib/api-client';
import { ProcessedHeatmapData, HeatmapRequest, HeatmapStatistics } from '@/lib/api-types';

// 히트맵 색상 구간 (사분위수 기반)
const getHeatmapColor = (value: number, statistics: HeatmapStatistics, type: 'district' | 'station' = 'district'): string => {
  const quartiles = type === 'district' ? statistics.district_traffic_quartiles : statistics.station_traffic_quartiles;
  const [q1, q2, q3] = quartiles;
  
  if (value <= q1) return '#fee5d9'; // 낮음 - 연한 주황
  if (value <= q2) return '#fcbba1'; // 보통 - 중간 주황  
  if (value <= q3) return '#fc9272'; // 높음 - 진한 주황
  return '#de2d26'; // 최고 - 빨강
};

// 히트맵 투명도 계산
const getHeatmapOpacity = (value: number, max: number): number => {
  return 0.3 + (value / max) * 0.5; // 0.3 ~ 0.8
};

interface SeoulHeatmapProps {
  analysisMonth: string;
  className?: string;
}

interface HeatmapMode {
  type: 'districts' | 'stations';
  selectedDistrict?: string;
}

export default function SeoulHeatmap({ analysisMonth, className = "" }: SeoulHeatmapProps) {
  // 상태 관리
  const [heatmapData, setHeatmapData] = useState<ProcessedHeatmapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>({ type: 'districts' });
  
  // 히트맵 설정
  const [settings, setSettings] = useState({
    showDistricts: true,
    showStations: false,
    showBoundaries: true,
    showLabels: true,
    minTrafficThreshold: 0
  });

  // 히트맵 데이터 로드
  const loadHeatmapData = useCallback(async () => {
    if (!analysisMonth) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const request: HeatmapRequest = {
        analysis_month: analysisMonth,
        include_station_details: true,
        min_traffic_threshold: settings.minTrafficThreshold > 0 ? settings.minTrafficThreshold : undefined
      };
      
      console.log('[SeoulHeatmap] Loading heatmap data:', request);
      const data = await trafficApiClient.getSeoulHeatmap(request);
      
      console.log('[SeoulHeatmap] Heatmap data loaded:', {
        districts: data.districts.length,
        stations: data.stations.length,
        totalTraffic: data.statistics.total_seoul_traffic
      });
      
      setHeatmapData(data);
    } catch (err) {
      console.error('[SeoulHeatmap] Failed to load heatmap data:', err);
      setError('히트맵 데이터를 불러올 수 없습니다.');
    } finally {
      setLoading(false);
    }
  }, [analysisMonth, settings.minTrafficThreshold]);

  // 데이터 로드 효과
  useEffect(() => {
    loadHeatmapData();
  }, [loadHeatmapData]);

  // 구 클릭 핸들러
  const handleDistrictClick = useCallback((districtName: string) => {
    console.log('[SeoulHeatmap] District clicked:', districtName);
    setHeatmapMode({ 
      type: 'stations', 
      selectedDistrict: districtName 
    });
  }, []);

  // 전체보기로 돌아가기
  const handleBackToDistricts = useCallback(() => {
    setHeatmapMode({ type: 'districts' });
  }, []);

  // 현재 표시할 데이터 계산
  const displayData = useMemo(() => {
    if (!heatmapData) return null;
    
    if (heatmapMode.type === 'districts') {
      return {
        type: 'districts' as const,
        items: heatmapData.districts,
        statistics: heatmapData.statistics
      };
    } else {
      // 선택된 구의 정류장들만 필터링
      const filteredStations = heatmapMode.selectedDistrict 
        ? heatmapData.stations.filter(station => station.districtName === heatmapMode.selectedDistrict)
        : heatmapData.stations;
      
      return {
        type: 'stations' as const,
        items: filteredStations,
        statistics: heatmapData.statistics,
        selectedDistrict: heatmapMode.selectedDistrict
      };
    }
  }, [heatmapData, heatmapMode]);

  // 통계 정보
  const statsInfo = heatmapData?.statistics;

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Map className="h-5 w-5" />
            서울시 교통량 히트맵
          </CardTitle>
          <CardDescription>교통량 데이터를 불러오는 중...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[500px] bg-gray-50 rounded-lg flex items-center justify-center">
            <div className="text-center space-y-3">
              <Activity className="h-8 w-8 animate-spin mx-auto text-blue-500" />
              <p className="text-sm text-muted-foreground">히트맵 데이터 로딩 중...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !heatmapData || !displayData) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <Map className="h-5 w-5" />
            서울시 교통량 히트맵
          </CardTitle>
          <CardDescription>{error || '데이터를 불러올 수 없습니다.'}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[500px] bg-gray-50 rounded-lg flex items-center justify-center">
            <div className="text-center space-y-3">
              <MapPin className="h-8 w-8 mx-auto text-gray-400" />
              <p className="text-sm text-muted-foreground">히트맵 데이터가 없습니다.</p>
              <Button onClick={loadHeatmapData} variant="outline" size="sm">
                다시 시도
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Map className="h-5 w-5" />
              서울시 교통량 히트맵
              {heatmapMode.type === 'stations' && heatmapMode.selectedDistrict && (
                <Badge variant="secondary">{heatmapMode.selectedDistrict}</Badge>
              )}
            </CardTitle>
            <CardDescription>
              {heatmapData.metadata.analysis_month} • {heatmapData.metadata.data_period}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            {heatmapMode.type === 'stations' && (
              <Button onClick={handleBackToDistricts} variant="outline" size="sm">
                전체보기
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* 통계 정보 */}
        {statsInfo && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {statsInfo.total_seoul_traffic.toLocaleString()}
              </div>
              <div className="text-sm text-muted-foreground">총 교통량</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {statsInfo.total_stations.toLocaleString()}
              </div>
              <div className="text-sm text-muted-foreground">총 정류장</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {displayData.type === 'districts' 
                  ? statsInfo.max_district_traffic.toLocaleString()
                  : statsInfo.max_station_traffic.toLocaleString()
                }
              </div>
              <div className="text-sm text-muted-foreground">
                최대 {displayData.type === 'districts' ? '구별' : '정류장'} 교통량
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {displayData.items.length}
              </div>
              <div className="text-sm text-muted-foreground">
                표시 {displayData.type === 'districts' ? '구' : '정류장'} 수
              </div>
            </div>
          </div>
        )}

        {/* 히트맵 컨트롤 */}
        <div className="flex flex-wrap gap-4 items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" />
              <span className="text-sm font-medium">표시 모드:</span>
              <Select
                value={heatmapMode.type}
                onValueChange={(value: 'districts' | 'stations') => 
                  setHeatmapMode({ type: value })
                }
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="districts">구별</SelectItem>
                  <SelectItem value="stations">정류장별</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* 임계값 설정 */}
            <div className="flex items-center gap-2">
              <span className="text-sm">최소 교통량:</span>
              <Select
                value={settings.minTrafficThreshold.toString()}
                onValueChange={(value) => 
                  setSettings(prev => ({ ...prev, minTrafficThreshold: parseInt(value) }))
                }
              >
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">전체</SelectItem>
                  <SelectItem value="100">100+</SelectItem>
                  <SelectItem value="500">500+</SelectItem>
                  <SelectItem value="1000">1K+</SelectItem>
                  <SelectItem value="5000">5K+</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 표시 옵션 */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSettings(prev => ({ ...prev, showBoundaries: !prev.showBoundaries }))}
              className={`flex items-center gap-1 px-3 py-1 rounded-md text-sm ${
                settings.showBoundaries ? 'bg-blue-100 text-blue-700' : 'bg-gray-100'
              }`}
            >
              {settings.showBoundaries ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              경계선
            </button>
            <button
              onClick={() => setSettings(prev => ({ ...prev, showLabels: !prev.showLabels }))}
              className={`flex items-center gap-1 px-3 py-1 rounded-md text-sm ${
                settings.showLabels ? 'bg-blue-100 text-blue-700' : 'bg-gray-100'
              }`}
            >
              {settings.showLabels ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              라벨
            </button>
          </div>
        </div>

        <Separator />

        {/* 색상 범례 */}
        {statsInfo && (
          <div className="flex items-center justify-center gap-4 p-4 bg-gray-50 rounded-lg">
            <span className="text-sm font-medium">교통량:</span>
            <div className="flex items-center gap-2">
              {displayData.type === 'districts' ? (
                <>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fee5d9' }}></div>
                    <span className="text-xs">~{statsInfo.district_traffic_quartiles[0].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fcbba1' }}></div>
                    <span className="text-xs">~{statsInfo.district_traffic_quartiles[1].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fc9272' }}></div>
                    <span className="text-xs">~{statsInfo.district_traffic_quartiles[2].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#de2d26' }}></div>
                    <span className="text-xs">{statsInfo.district_traffic_quartiles[2].toLocaleString()}+</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fee5d9' }}></div>
                    <span className="text-xs">~{statsInfo.station_traffic_quartiles[0].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fcbba1' }}></div>
                    <span className="text-xs">~{statsInfo.station_traffic_quartiles[1].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fc9272' }}></div>
                    <span className="text-xs">~{statsInfo.station_traffic_quartiles[2].toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-4 h-4 rounded" style={{ backgroundColor: '#de2d26' }}></div>
                    <span className="text-xs">{statsInfo.station_traffic_quartiles[2].toLocaleString()}+</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 히트맵 표시 영역 */}
        <div className="relative h-[500px] bg-gray-100 rounded-lg overflow-hidden">
          {/* 임시 히트맵 표시 (실제 지도 라이브러리로 교체 예정) */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
                <Map className="h-8 w-8 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">
                  {displayData.type === 'districts' ? '구별' : '정류장별'} 히트맵
                </h3>
                <p className="text-sm text-muted-foreground">
                  실제 지도 라이브러리 연동 예정
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {displayData.items.length}개 {displayData.type === 'districts' ? '구' : '정류장'} 데이터 준비됨
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 상위 랭킹 표시 */}
        <div>
          <h4 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            {displayData.type === 'districts' ? '구별' : '정류장별'} 교통량 순위
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayData.items
              .slice(0, 6)
              .map((item, index) => (
                <div
                  key={displayData.type === 'districts' ? (item as any).code : (item as any).id}
                  className="p-3 bg-white border rounded-lg hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => {
                    if (displayData.type === 'districts') {
                      handleDistrictClick((item as any).name);
                    }
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={index < 3 ? "default" : "secondary"}>
                        #{index + 1}
                      </Badge>
                      <span className="font-medium">
                        {displayData.type === 'districts' ? (item as any).name : (item as any).name}
                      </span>
                    </div>
                    {displayData.type === 'districts' && (
                      <TrendingUp className="h-4 w-4 text-blue-500" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">총 교통량</span>
                      <span className="font-semibold">
                        {(item as any).totalTraffic.toLocaleString()}명
                      </span>
                    </div>
                    {displayData.type === 'districts' && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">정류장 수</span>
                        <span>{(item as any).stationCount}개</span>
                      </div>
                    )}
                    {displayData.type === 'stations' && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">일평균</span>
                        <span>{Math.round((item as any).dailyAverage).toLocaleString()}명</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}