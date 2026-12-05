% A 180-degree phase lag turns negative feedback into positive feedback.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

phi = 120;                % phase lag of L at this frequency (deg); try 180
gain = 0.8;               % |L(jw)|; try 1.2

wt = linspace(0, 4*pi, 801);
e = sin(wt);                         % signal going into L
y = gain*sin(wt - deg2rad(phi));     % signal coming out of L
figure; hold on;
plot(wt, e, "Color", c.blue);
plot(wt, y, "Color", c.orange);
plot(wt, -y, "--", "Color", c.purple);
xlabel("\omega t (rad)"); ylabel("signal");
legend("e, into L", "y, out of L", "-y, fed back");
