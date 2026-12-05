% Open-loop and closed-loop cruise control on a road with a hill.
% Model: vdot = u - c*v^2 - g*sin(phi), with the throttle u limited to [-5, 3] m/s^2.
% ME 3017, Unit 1.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81;  v_des = 20;      % gravity (m/s^2) and desired speed (m/s)
c_hat = 6e-4;               % drag constant the controllers assume (1/m)
k = 0.5;                    % feedback gain (1/s)
grade = 5;                  % hill grade (percent)
ratio = 1.0;                % true drag / assumed drag
c_true = ratio*c_hat;
hill = [500 800];           % where the hill starts and ends (m)

open_loop   = @(v) c_hat*v_des^2;
closed_loop = @(v) c_hat*v^2 + k*(v_des - v);

dt = 0.01;  t = 0:dt:60;
figure; hold on;
controllers = {open_loop, closed_loop};
names = ["open loop", "closed loop"];
for j = 1:2
    p = 0;  v = v_des;  vs = zeros(size(t));
    for i = 1:numel(t)
        u = min(3, max(-5, controllers{j}(v)));
        slope = g*sin(atan(grade/100))*(p >= hill(1) && p <= hill(2));
        vs(i) = v;
        v = max(0, v + dt*(u - c_true*v*abs(v) - slope));
        p = p + dt*v;
    end
    plot(t, vs, "DisplayName", names(j));
end
yline(v_des, "--", "Color", c.gray, "LineWidth", 1.5, "DisplayName", "desired");
xlabel("time $t$ (s)"); ylabel("speed $v$ (m/s)"); legend("Location", "best");
