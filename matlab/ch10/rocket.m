% Balancing a rocket on its engine with a delayed PD controller.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

a = 4; b = 10;            % tilt dynamics theta'' = a theta + b delta
kp = 1; kd = 0.3;         % controller delta = -(kp theta + kd theta') from T seconds ago
T = 0.05;                 % delay (s); try 0.2 and 0.3
theta0 = deg2rad(5);      % the rocket sat at this tilt before t = 0

dt = 0.0005; tEnd = 8;
n = round(tEnd/dt); lag = round(T/dt);
theta = zeros(1, n+1); omega = zeros(1, n+1);
theta(1) = theta0;
last = n + 1;
for k = 1:n
    j = k - lag;
    if j >= 1
        thd = theta(j); omd = omega(j);
    else
        thd = theta0; omd = 0;
    end
    delta = -(kp*thd + kd*omd);
    omega(k+1) = omega(k) + dt*(a*theta(k) + b*delta);    % semi-implicit Euler
    theta(k+1) = theta(k) + dt*omega(k+1);
    if abs(theta(k+1)) > deg2rad(60)
        last = k + 1;
        fprintf("lost control at t = %.2f s\n", (last - 1)*dt);
        break
    end
end

% Delay at which a pair of closed-loop poles reaches s = +-jw.
W = max(real(roots([1, 2*a - (b*kd)^2, a^2 - (b*kp)^2])));
w = sqrt(W);
fprintf("critical delay T* = %.3f s at %.3f rad/s\n", atan2(kd*w, kp)/w, w);
% The Control System Toolbox reports the same number as the delay margin:
% S = allmargin(tf(b*[kd kp], [1 0 -a])); S.DelayMargin

t = (0:last-1)*dt;
figure;
plot(t, rad2deg(theta(1:last)), "Color", c.blue);
xlim([0 tEnd]);
xlabel("time t (s)"); ylabel("tilt \theta (deg)");
