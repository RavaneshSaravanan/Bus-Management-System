# API contract used by the frontend (base: /api, JSON, Bearer JWT)

Errors: HTTP status + `{ message, code? }`. 401 on any call (except login) logs the user out.
Roles: SUPER_ADMIN, ADMIN, SECURITY. Enforce them on the backend.
Dates: ISO strings. Timezone comes from settings.timezone.

## Auth
- POST /auth/login {username,password} -> {token, user{_id,name,username,role,isActive,lastLoginAt}}
- GET /auth/me -> {user}
- POST /auth/logout
- POST /auth/change-password {currentPassword,newPassword} -> {token}

## Settings
- GET /settings/public (no auth) -> {appName,primaryColor,secondaryColor,logoUrl,timezone}
- GET /settings (SA) -> public fields + {duplicateScanWindowSeconds,securityCanCorrect,maxHeadcount,headcountBasis: ALL|IN|OUT}
- PUT /settings (SA) same fields -> settings
- POST /settings/logo (SA, multipart field "logo", png/jpg) -> settings ; DELETE /settings/logo -> settings

## Users (SA full; ADMIN read-only, SECURITY users only)
- GET /users?q= -> {items:[user]}
- POST /users {name,username,email,role,password} -> {user}
- PUT /users/:id {name,email,role,isActive}
- POST /users/:id/reset-password {newPassword} -> {message}
- DELETE /users/:id

## Buses (SA, ADMIN)
- GET /buses?q=&active=1|0 -> {items:[{_id,regNo,name,route:{_id,name,code,distanceKm}|null,isActive,currentStatus:'IN'|'OUT',createdAt}]}
- POST /buses {regNo,name,routeId,isActive} ; PUT /buses/:id (same, partial) ; DELETE /buses/:id (SA)
- GET /buses/:id/qr -> {id,regNo,name,code,dataUrl(PNG data URL)}
- POST /buses/:id/regenerate-qr (SA) -> {id,regNo,dataUrl}
- POST /buses/qr/batch {ids|null} -> {items:[{id,regNo,name,dataUrl}]}
- POST /buses/qr/zip {ids:[]} -> application/zip (blob)
- QR content format: `BUSGATE:<unique id>`

## Routes / Shifts (all roles read; SA write)
- GET/POST /routes, PUT/DELETE /routes/:id : {_id,name,code,distanceKm,isActive} -> {items} / {item}
- GET/POST /shifts, PUT/DELETE /shifts/:id : {_id,name,startTime,endTime,isActive}

## Gate (SECURITY, SUPER_ADMIN)
- GET /gate/options -> {routes,shifts (active only), settings:{maxHeadcount,securityCanCorrect,duplicateScanWindowSeconds,timezone}}
- GET /gate/lookup?code=BUSGATE:xxx -> {bus}   bus = {id,regNo,name,isActive,currentStatus,nextType,lastScanAt,route:{id,name,code,distanceKm}|null}
- GET /gate/search?q= -> {items:[bus]} ; GET /gate/bus/:id -> {bus}
- POST /gate/record {busId,routeId,shiftId,headcount,expectedType,source:'QR'|'MANUAL_SEARCH'} -> {transaction,timezone}
  transaction = {id,busId,busRegNo,type,timestamp,routeName,shiftName,headcount,userName,source,isCorrection,tripCompleted}
  409 codes used by UI: DUPLICATE_SCAN, STATE_CHANGED, CONCURRENT_SCAN, UNKNOWN_QR, BUS_INACTIVE
- POST /gate/correct {busId,newStatus,reason} -> {transaction,timezone}
- GET /gate/recent?limit=10 -> {items:[transaction + originalStatus,correctionReason]}

## Transactions (SA, ADMIN)
- GET /transactions?from=&to=&busId=&routeId=&shiftId=&userId=&status=&page=&limit= -> {items:[{_id,busRegNo,type,timestamp,routeName,shiftName,headcount,userName,source,isCorrection,originalStatus,correctionReason,tripCompleted}],total,page,pages}

## Dashboard (SA, ADMIN)
- GET /dashboard/summary -> {totalBuses,inside,enteredToday,exitedToday,headcountToday,tripsToday,kmToday}
- GET /dashboard/live?q=&status= -> {items:[{id,regNo,status,route,shift,lastAt,headcount,lastUser,corrected}]}
- GET /dashboard/analytics?days=30 -> {hourly:[{hour,IN,OUT}],daily:[{date,IN,OUT,trips,headcount,km}],weekly,monthly:[{month,IN,OUT}],routeUsage:[{route,movements,trips,km,headcount}],shiftUsage:[{shift,IN,OUT,movements,headcount}],recent:[{id,bus,type,at,user,corrected,headcount}]}

## Reports (SA, ADMIN)
- GET /reports/:type?from=&to=&busId=&routeId=&shiftId=&status=&userId=&format=xlsx|pdf
  types: daily, monthly, bus-history, route-wise, shift-wise, headcount, kilometres, inside, security-activity
  JSON -> {title,filters,generatedAt,columns:[{key,label,align}],rows:[{...}],summary:[{label,value}],notes:[{label,value}]}
  format=xlsx|pdf -> file download (blob)

## Logs (SA all; ADMIN security only)
- GET /logs?from=&to=&action=&role=&page= -> {items:[{_id,timestamp,userName,userRole,action,previousValue,updatedValue,meta}],total,page,pages,actions:[string]}
