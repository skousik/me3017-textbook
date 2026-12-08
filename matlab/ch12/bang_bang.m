% On-off (bang-bang) attitude control of a spacecraft, J*theta'' = u.
% ME 3017, Unit 12.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

J = 1; umax = 0.2;       % inertia and thruster torque
theta0 = deg2rad(60);    % initial pointing error
tau = 1;                 % look-ahead time (s) for the error-and-rate law
dead = 0.01;             % deadband (rad)
dt = 0.002; t = 0:dt:40;

laws = {@(e, edot) e, @(e, edot) e + tau*edot};
names = ["error only", "error and rate"];
colors = {c.blue, c.orange};
figure; hold on;
for j = 1:2
    th = zeros(size(t)); x = theta0; v = 0;
    for i = 1:numel(t)
        th(i) = x;
        s = laws{j}(-x, -v);              % error e = 0 - theta
        u = umax*sign(s)*(abs(s) >= dead);
        x = x + v*dt + 0.5*u/J*dt^2;      % exact update for constant torque
        v = v + u/J*dt;
    end
    plot(t, rad2deg(th), "Color", colors{j}, "DisplayName", names(j));
end
xlabel("time $t$ (s)"); ylabel("angle $\theta$ (deg)"); legend("Location", "best");
